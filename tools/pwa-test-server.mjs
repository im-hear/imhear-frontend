// Local production-build test harness: no real backend, users or broker credentials.
import { createServer } from 'node:http'
import { URL } from 'node:url'
import { Buffer } from 'node:buffer'
import { readFile } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'
const root = resolve('dist')
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}
let version = 0,
  writes = 0
createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:4173')
  response.setHeader('Cache-Control', 'no-store')
  if (url.pathname === '/__pwa-test__/upgrade' && request.method === 'POST') {
    version++
    response.end('ok')
    return
  }
  if (url.pathname === '/__pwa-test__/writes') {
    response.end(String(writes))
    return
  }
  if (/^\/(api|oauth2|webauthn)\//.test(url.pathname)) {
    if (request.method !== 'GET') writes++
    response.setHeader('Content-Type', 'application/json')
    response.end(
      JSON.stringify({
        privateMarker: 'PWA_TEST_PRIVATE',
        providers: { google: false, kakao: false, passkey: false },
        authenticated: false,
        user: null,
        accountReadAllowed: false,
      }),
    )
    return
  }
  try {
    let path = resolve(root, '.' + decodeURIComponent(url.pathname))
    if (path !== root && !path.startsWith(root + sep)) {
      response.writeHead(403).end()
      return
    }
    if (!extname(path)) path = resolve(root, 'index.html')
    let data = await readFile(path)
    if (url.pathname === '/sw.js')
      data = Buffer.concat([
        data,
        Buffer.from(`\n// test deployment ${version}\n`),
      ])
    response.setHeader(
      'Content-Type',
      mime[extname(path)] ?? 'application/octet-stream',
    )
    response.end(data)
  } catch {
    response.writeHead(404).end()
  }
}).listen(4173, '127.0.0.1')
