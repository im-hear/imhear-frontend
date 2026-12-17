import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, writeFile, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { createServer } from 'node:net'
import {
  assertAuthReport,
  mailpitPort,
  reusableImage,
  assertImageRevision,
} from './auth-ci-contract.mjs'

const frontend = resolve(process.argv[2] ?? '.')
const backend = resolve(process.argv[3] ?? '../imhear-backend')
const prefix = 'imhear-auth-ci-' + randomBytes(6).toString('hex')
const port = mailpitPort(process.env.AUTH_MAILPIT_PORT)
const network = prefix + '-net'
const volume = prefix + '-keys'
const containers = new Set()
const ownedImages = new Set()
let frontendImage, backendImage
const summary = {
  status: 'failed',
  frontend: '',
  backend: '',
  frontendDirty: false,
  backendDirty: false,
  images: {},
  suites: [],
}
const directory = await mkdtemp(join(tmpdir(), 'imhear-auth-ci-'))
const evidence = join(frontend, 'var/auth-ci/summary.json')
let ownsNetwork = false,
  ownsVolume = false,
  child,
  interrupted = false
const started = Date.now()

function run(
  command,
  args,
  { cwd = frontend, env = {}, quiet = false, timeout = 120000 } = {},
) {
  if (interrupted) throw new Error('Authentication gate interrupted')
  return new Promise((yes, no) => {
    const proc = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit',
      windowsHide: true,
    })
    child = proc
    let output = ''
    if (quiet)
      proc.stdout.on('data', (data) => {
        output += data
      })
    // Do not forward env files, SQL errors, or private material to CI artifacts.
    if (quiet) proc.stderr.resume()
    const timer = setTimeout(() => proc.kill(), timeout)
    proc.on('error', (error) => {
      clearTimeout(timer)
      no(error)
    })
    proc.on('close', (code) => {
      clearTimeout(timer)
      if (child === proc) child = undefined
      if (code === 0) yes(output.trim())
      else no(new Error(`${command} failed (${code ?? 'terminated'})`))
    })
  })
}
const docker = (args, options) => run('docker', args, options)
async function prepareImage(kind, directory, revision, provided) {
  const reference = reusableImage(provided)
  const name = reference ?? prefix + '-' + kind
  if (!reference) {
    ownedImages.add(name)
    await docker(
      [
        'build',
        '--label',
        `org.opencontainers.image.revision=${revision}`,
        '-t',
        name,
        directory,
      ],
      { timeout: 600000 },
    )
  }
  const metadata = JSON.parse(
    await docker(['image', 'inspect', '--format', '{{json .}}', name], {
      quiet: true,
    }),
  )
  summary.images[kind] = {
    source: reference ? 'verified-artifact' : 'source-build',
    id: assertImageRevision(metadata, revision),
  }
  return metadata.Id
}
async function launch(name, args, env = {}) {
  await docker(
    [
      'run',
      '-d',
      '--name',
      name,
      '--label',
      `imhear.auth-ci=${prefix}`,
      '--network',
      network,
      ...args,
    ],
    { env, quiet: true },
  )
  containers.add(name)
}
async function waitFor(check, description) {
  for (let attempt = 0; attempt < 90 && !interrupted; attempt++) {
    try {
      if (await check()) return
    } catch {
      /* Dependency is still starting. */
    }
    await new Promise((done) => setTimeout(done, 1000))
  }
  throw new Error(`Timed out waiting for ${description}`)
}
async function available(value) {
  await new Promise((yes, no) => {
    const server = createServer()
    server.once('error', () =>
      no(
        new Error(`Port ${value} is busy; no existing process will be stopped`),
      ),
    )
    server.listen(Number(value), '127.0.0.1', () => server.close(yes))
  })
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    interrupted = true
    child?.kill()
  })

try {
  await available(5173)
  await available(port)
  summary.frontend = await run('git', ['rev-parse', 'HEAD'], { quiet: true })
  summary.backend = await run('git', ['rev-parse', 'HEAD'], {
    cwd: backend,
    quiet: true,
  })
  summary.frontendDirty = Boolean(
    await run('git', ['status', '--porcelain'], { quiet: true }),
  )
  summary.backendDirty = Boolean(
    await run('git', ['status', '--porcelain'], { cwd: backend, quiet: true }),
  )
  frontendImage = await prepareImage(
    'frontend',
    frontend,
    summary.frontend,
    process.env.AUTH_CI_FRONTEND_IMAGE,
  )
  backendImage = await prepareImage(
    'backend',
    backend,
    summary.backend,
    process.env.AUTH_CI_BACKEND_IMAGE,
  )
  await docker(
    ['network', 'create', '--label', `imhear.auth-ci=${prefix}`, network],
    { quiet: true },
  )
  ownsNetwork = true
  await docker(
    ['volume', 'create', '--label', `imhear.auth-ci=${prefix}`, volume],
    { quiet: true },
  )
  ownsVolume = true
  // Generate ephemeral keys directly into a volume outside both build contexts.
  await docker(
    [
      'run',
      '--rm',
      '--network',
      'none',
      '--mount',
      `type=volume,src=${volume},dst=/keys`,
      'node:26.13.1-alpine',
      'node',
      '-e',
      `
    const fs=require('node:fs'),crypto=require('node:crypto');
    const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:3072});
    fs.writeFileSync('/keys/private.pem',privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o400});
    fs.writeFileSync('/keys/public.json',JSON.stringify({keys:[{...publicKey.export({format:'jwk'}),kid:'ci-active',use:'sig',alg:'RS256'}]}),{mode:0o400});
    for(const file of ['/keys/private.pem','/keys/public.json']) fs.chownSync(file,10001,10001);
  `,
    ],
    { quiet: true },
  )
  const mysqlPassword = randomBytes(24).toString('hex')
  const redisPassword = randomBytes(24).toString('hex')
  await launch(
    prefix + '-mysql',
    [
      '--network-alias',
      'auth-mysql',
      '-e',
      'MYSQL_ROOT_PASSWORD',
      '-e',
      'MYSQL_PASSWORD',
      '-e',
      'MYSQL_DATABASE=imhear_member_test',
      '-e',
      'MYSQL_USER=imhear_member',
      'mysql:8.4',
    ],
    {
      MYSQL_ROOT_PASSWORD: randomBytes(24).toString('hex'),
      MYSQL_PASSWORD: mysqlPassword,
    },
  )
  await launch(prefix + '-redis', [
    '--network-alias',
    'auth-redis',
    'redis:7.2-alpine',
    'redis-server',
    '--save',
    '',
    '--appendonly',
    'no',
    '--requirepass',
    redisPassword,
  ])
  await launch(prefix + '-mail', [
    '--network-alias',
    'auth-mail',
    '-p',
    `127.0.0.1:${port}:8025`,
    'axllent/mailpit:v1.34.1',
  ])
  await waitFor(async () => {
    await docker(
      [
        'exec',
        '-e',
        'MYSQL_PWD',
        prefix + '-mysql',
        'mysql',
        '-h',
        '127.0.0.1',
        '-uimhear_member',
        'imhear_member_test',
        '-e',
        'SELECT 1',
      ],
      { env: { MYSQL_PWD: mysqlPassword }, quiet: true, timeout: 5000 },
    )
    return true
  }, 'isolated MySQL')
  const base = {
    SERVER_PORT: '8081',
    MEMBER_ENABLED: 'true',
    MEMBER_PASSWORD_ENABLED: 'false',
    MEMBER_PASSKEYS_ENABLED: 'true',
    MEMBER_DB_URL: 'jdbc:mysql://auth-mysql:3306/imhear_member_test',
    MEMBER_DB_USER: 'imhear_member',
    MEMBER_DB_PASSWORD: mysqlPassword,
    MEMBER_REDIS_HOST: 'auth-redis',
    MEMBER_REDIS_PORT: '6379',
    MEMBER_REDIS_PASSWORD: redisPassword,
    MEMBER_REDIS_DATABASE: '13',
    MEMBER_MAIL_HOST: 'auth-mail',
    MEMBER_MAIL_PORT: '1025',
    MEMBER_MAIL_USERNAME: '',
    MEMBER_MAIL_PASSWORD: '',
    MEMBER_MAIL_STARTTLS: 'false',
    MEMBER_MAIL_FROM: 'no-reply@imhear.local',
    MEMBER_COOKIE_SECURE: 'false',
    MEMBER_PASSKEY_RP_ID: 'localhost',
    MEMBER_PASSKEY_ORIGIN: 'http://localhost:5173',
    MEMBER_FRONTEND_URL: 'http://localhost:5173',
    MEMBER_JWT_PRIVATE_KEY_FILE: '/keys/private.pem',
    MEMBER_JWT_PUBLIC_JWKS_FILE: '/keys/public.json',
    MEMBER_JWT_KEY_ID: 'ci-active',
    MARKET_PIPELINE_ENABLED: 'false',
    DOCUMENTS_STORE_ENABLED: 'false',
    QUOTE_EVENTS_ENABLED: 'false',
    QUOTE_STREAM_ENABLED: 'false',
  }
  const backendName = prefix + '-backend'
  const frontendName = prefix + '-frontend'
  const envFile = join(directory, 'backend.env')
  let nginxStarted = false
  for (const [suite, config, minimum] of [
    ['docker', 'playwright.auth-docker.config.ts', 15],
    ['binding', 'playwright.auth-binding.config.ts', 2],
  ]) {
    const namespace = `${prefix}:${suite}`
    const values = {
      ...base,
      MEMBER_TOKEN_NAMESPACE: namespace + ':tokens',
      MEMBER_PASSKEY_NAMESPACE: namespace + ':flows',
      MEMBER_RATE_LIMIT_NAMESPACE: namespace + ':limits',
    }
    await writeFile(
      envFile,
      Object.entries(values)
        .map(([key, value]) => `${key}=${value}`)
        .join('\n') + '\n',
      { mode: 0o600 },
    )
    await launch(backendName, [
      '--network-alias',
      'host.docker.internal',
      '--env-file',
      envFile,
      '--mount',
      `type=volume,src=${volume},dst=/keys,readonly`,
      backendImage,
    ])
    if (!nginxStarted) {
      await launch(frontendName, [
        '-p',
        '127.0.0.1:5173:80',
        '-e',
        'BACKEND_UPSTREAM=host.docker.internal:8081',
        frontendImage,
      ])
      nginxStarted = true
    }
    await waitFor(async () => {
      const response = await fetch('http://localhost:5173/api/v1/auth/csrf', {
        signal: AbortSignal.timeout(2000),
      })
      return (
        response.status === 200 &&
        response.headers.get('cache-control')?.includes('no-store')
      )
    }, 'Nginx → Spring authentication')
    const file = join(directory, suite + '.json')
    await run(
      process.execPath,
      [
        join(frontend, 'node_modules/@playwright/test/cli.js'),
        'test',
        '--config',
        config,
        '--forbid-only',
        '--retries=0',
        '--trace=off',
        '--reporter=list,./tools/auth-ci-reporter.mjs',
      ],
      {
        timeout: 600000,
        env: {
          AUTH_DOCKER_CONTAINER: frontendName,
          AUTH_MAILPIT_PORT: port,
          AUTH_CI_REPORT: file,
        },
      },
    )
    const counts = assertAuthReport(
      JSON.parse(await readFile(file, 'utf8')),
      minimum,
    )
    summary.suites.push({ name: suite, ...counts })
    await docker(['rm', '-f', backendName], { quiet: true })
    containers.delete(backendName)
  }
  summary.status = 'passed'
} catch (error) {
  console.error('Authentication gate failed:', error.message)
  process.exitCode = 1
} finally {
  // Only resources created by this invocation are removed. No prune/FLUSHDB/global stop.
  interrupted = false
  for (const name of [...containers].reverse()) {
    try {
      await docker(['rm', '-f', name], { quiet: true })
    } catch {
      process.exitCode = 1
    }
  }
  if (ownsVolume)
    try {
      await docker(['volume', 'rm', volume], { quiet: true })
    } catch {
      process.exitCode = 1
    }
  if (ownsNetwork)
    try {
      await docker(['network', 'rm', network], { quiet: true })
    } catch {
      process.exitCode = 1
    }
  for (const image of ownedImages) {
    try {
      await docker(['image', 'rm', image], { quiet: true })
    } catch {
      /* A build may not have completed. */
    }
  }
  await rm(directory, { recursive: true, force: true })
  summary.durationMs = Date.now() - started
  if (process.exitCode) summary.status = 'failed'
  await mkdir(resolve(evidence, '..'), { recursive: true })
  await writeFile(evidence, JSON.stringify(summary, null, 2) + '\n')
  console.log(JSON.stringify(summary))
}
