import { execFileSync } from 'node:child_process'
import process from 'node:process'
export default async function verifyDockerTestTarget() {
  const container =
    process.env.AUTH_DOCKER_CONTAINER ?? 'imhear-frontend-pr43-auth'
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(container))
    throw new Error('Invalid test container name')
  const options = { encoding: 'utf8' as const, timeout: 10000 }
  const upstream = execFileSync(
    'docker',
    [
      'inspect',
      '--format',
      '{{range .Config.Env}}{{if eq . "BACKEND_UPSTREAM=host.docker.internal:8081"}}yes{{end}}{{end}}',
      container,
    ],
    options,
  ).trim()
  const port = execFileSync(
    'docker',
    ['port', container, '80/tcp'],
    options,
  ).trim()
  if (upstream !== 'yes' || port !== '127.0.0.1:5173')
    throw new Error(
      'Docker auth tests require the isolated 8081 upstream published on 127.0.0.1:5173',
    )
  const csrf = await fetch('http://localhost:5173/api/v1/auth/csrf', {
    signal: AbortSignal.timeout(5000),
  })
  if (
    csrf.status !== 200 ||
    !csrf.headers.get('server')?.includes('nginx') ||
    !csrf.headers.get('cache-control')?.includes('no-store')
  )
    throw new Error('Docker authentication proxy is not ready')
}
