import { createServer, type ServerResponse } from 'node:http'
import { expect, test } from '@playwright/test'

const originalMember = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'synthetic@example.test',
  displayName: '이전 회원',
  investmentProfileConsent: false,
}
const refreshedMember = { ...originalMember, displayName: '갱신한 회원' }

async function apiServer(failRefresh: boolean) {
  const calls = { member: 0, refresh: 0 }
  let partial: ServerResponse | undefined
  const server = createServer((request, response) => {
    const json = (value: unknown, status = 200) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(value))
    }
    const broken = () => {
      partial = response
      response.writeHead(401, { 'Content-Type': 'application/problem+json' })
      response.flushHeaders()
      response.write('{"code":')
    }
    switch (request.url) {
      case '/':
        response.writeHead(200, { 'Content-Type': 'text/html' })
        response.end('<!doctype html><title>HTTP response boundary</title>')
        break
      case '/api/v1/members/security/passkeys':
        json({ passkeyRegistered: true, passwordEnabled: true })
        break
      case '/api/v1/members/me':
        calls.member++
        if (calls.member > 1) json(refreshedMember)
        else if (failRefresh) json({ code: 'ACCESS_TOKEN_INVALID' }, 401)
        else broken()
        break
      case '/api/v1/auth/csrf':
        json({ headerName: 'X-CSRF-TOKEN', token: 'synthetic-csrf' })
        break
      case '/api/v1/auth/refresh':
        calls.refresh++
        if (failRefresh) broken()
        else
          json({
            tokenType: 'Bearer',
            accessToken: 'header.payload.signature',
            expiresAt: '2099-01-01T00:00:00Z',
            member: refreshedMember,
          })
        break
      default:
        response.writeHead(404).end()
    }
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (!address || typeof address === 'string')
    throw new Error('Missing test port')
  return {
    origin: `http://127.0.0.1:${address.port}`,
    calls,
    disconnect() {
      if (!partial) throw new Error('No response headers were sent')
      partial.destroy()
    },
    async close() {
      server.closeAllConnections()
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    },
  }
}

for (const failRefresh of [false, true]) {
  for (const failure of ['disconnect', 'timeout'] as const) {
    test(`received 401 survives body ${failure} and ${failRefresh ? 'clears an expired session' : 'refreshes and retries the member read'}`, async ({
      page,
    }) => {
      const api = await apiServer(failRefresh)
      try {
        await page.clock.install()
        await page.goto(api.origin)
        const sourceOrigin = test.info().project.use.baseURL!
        const moduleUrl = new URL(
          '/src/features/auth/stores/session.ts',
          sourceOrigin,
        ).href
        const failedPath = failRefresh
          ? '/api/v1/auth/refresh'
          : '/api/v1/members/me'
        const received = page.waitForResponse(
          (response) =>
            response.url() === api.origin + failedPath &&
            response.status() === 401,
        )
        const outcome = page.evaluate(
          async ({ moduleUrl, originalMember }) => {
            const { createAuthSession } = await import(moduleUrl)
            const session = createAuthSession()
            session.accept({
              accessToken: 'synthetic-initial-token',
              expiresAt: '2099-01-01T00:00:00Z',
              member: originalMember,
            })
            await session.loadSecurity()
            let failure: { code: unknown; status: unknown } | null = null
            try {
              await session.loadMember()
            } catch (error) {
              const value = error as { code?: unknown; status?: unknown }
              failure = { code: value.code, status: value.status }
            }
            const state = JSON.parse(JSON.stringify(session.state))
            if (state.status === 'anonymous') await session.loadMember()
            session.dispose()
            return { state, failure }
          },
          { moduleUrl, originalMember },
        )
        await received
        // A native response event confirms headers arrived before the body is failed.
        await page.evaluate(() => Promise.resolve())
        if (failure === 'disconnect') api.disconnect()
        else await page.clock.fastForward(15000)
        const result = await outcome
        expect(api.calls.refresh).toBe(1)
        if (failRefresh) {
          expect(result.failure).toEqual({
            code:
              failure === 'timeout' ? 'REQUEST_TIMEOUT' : 'INVALID_RESPONSE',
            status: 401,
          })
          expect(result.state).toEqual({
            member: null,
            security: null,
            status: 'anonymous',
          })
          expect(api.calls.member).toBe(1)
        } else {
          expect(result.failure).toBeNull()
          expect(result.state).toEqual({
            member: refreshedMember,
            security: null,
            status: 'authenticated',
          })
          expect(api.calls.member).toBe(2)
        }
      } finally {
        await page.close()
        await api.close()
      }
    })
  }
}
