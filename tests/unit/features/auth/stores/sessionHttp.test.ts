import { createPinia, disposePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAuthSession } from '@/features/auth/stores/session'
import { AppError } from '@/lib/http'

const member = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'first@example.test',
  displayName: '첫 회원',
  investmentProfileConsent: false,
}
const nextMember = {
  ...member,
  id: '10000000-0000-4000-8000-000000000002',
  email: 'next@example.test',
  displayName: '다음 회원',
}
const tokens = (value = member) => ({
  tokenType: 'Bearer',
  accessToken: 'synthetic.payload.signature',
  expiresAt: '2099-01-01T00:00:00Z',
  member: value,
})
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
const path = (input: Request) => new URL(input.url).pathname
let pinia: Pinia

beforeEach(() => {
  pinia = createPinia()
  vi.useFakeTimers()
  vi.stubGlobal('navigator', {
    locks: {
      request: vi.fn((_name: string, work: () => unknown) =>
        Promise.resolve().then(work),
      ),
    },
  })
})
afterEach(() => {
  disposePinia(pinia)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function brokenBody(input: Request, failure: 'disconnect' | 'timeout') {
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"partial":'))
        if (failure === 'disconnect')
          controller.error(new TypeError('connection terminated'))
        else
          input.signal.addEventListener(
            'abort',
            () => controller.error(input.signal.reason),
            { once: true },
          )
      },
    }),
    { status: 401, headers: { 'Content-Type': 'application/json' } },
  )
}
const observe = (promise: Promise<unknown>) =>
  promise.then(
    () => ({ ok: true as const }),
    (error: unknown) => ({ ok: false as const, error }),
  )

it.each(['disconnect', 'timeout'] as const)(
  'refreshes exactly once after a 401 response body %s and applies the retried member',
  async (failure) => {
    let reads = 0
    const fetcher = vi.fn(async (input: Request) => {
      switch (path(input)) {
        case '/api/v1/members/me':
          return ++reads === 1 ? brokenBody(input, failure) : json(nextMember)
        case '/api/v1/auth/csrf':
          return json({ headerName: 'X-CSRF-TOKEN', token: 'synthetic-csrf' })
        case '/api/v1/auth/refresh':
          return json(tokens(nextMember))
        default:
          throw new Error('Unexpected synthetic endpoint')
      }
    })
    vi.stubGlobal('fetch', fetcher)
    const session = createAuthSession(pinia)
    session.accept(tokens())
    const pending = observe(session.loadMember())
    await vi.advanceTimersByTimeAsync(15000)
    expect(await pending).toEqual({ ok: true })
    expect(reads).toBe(2)
    expect(
      fetcher.mock.calls.filter(
        ([input]) => path(input) === '/api/v1/auth/refresh',
      ),
    ).toHaveLength(1)
    expect(session.state.member).toEqual(nextMember)
    expect(session.state.status).toBe('authenticated')
    expect(vi.getTimerCount()).toBe(0)
  },
)

it.each(['disconnect', 'timeout'] as const)(
  'clears member, security and bearer access when the refresh 401 body %s',
  async (failure) => {
    const fetcher = vi.fn(async (input: Request) => {
      switch (path(input)) {
        case '/api/v1/members/security/passkeys':
          return json({ passkeyRegistered: true, passwordEnabled: true })
        case '/api/v1/members/me':
          return json({ code: 'ACCESS_TOKEN_INVALID' }, 401)
        case '/api/v1/auth/csrf':
          return json({ headerName: 'X-CSRF-TOKEN', token: 'synthetic-csrf' })
        case '/api/v1/auth/refresh':
          return brokenBody(input, failure)
        default:
          throw new Error('Unexpected synthetic endpoint')
      }
    })
    vi.stubGlobal('fetch', fetcher)
    const session = createAuthSession(pinia)
    session.accept(tokens())
    await session.loadSecurity()
    expect(session.state.security?.passkeyRegistered).toBe(true)
    const pending = observe(session.loadMember())
    await vi.advanceTimersByTimeAsync(15000)
    const result = await pending
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatchObject({ status: 401 })
    expect(session.state).toMatchObject({
      member: null,
      security: null,
      status: 'anonymous',
    })
    const count = fetcher.mock.calls.length
    await session.loadMember()
    expect(fetcher).toHaveBeenCalledTimes(count)
    expect(vi.getTimerCount()).toBe(0)
  },
)

it('does not refresh or replace a new account when the previous 401 body times out late', async () => {
  const fetcher = vi.fn(async (input: Request) => brokenBody(input, 'timeout'))
  vi.stubGlobal('fetch', fetcher)
  const session = createAuthSession(pinia)
  session.accept(tokens())
  const pending = observe(session.loadMember())
  await vi.advanceTimersByTimeAsync(0)
  expect(fetcher).toHaveBeenCalledTimes(1)
  session.clearLocal()
  session.accept(tokens(nextMember))
  await vi.advanceTimersByTimeAsync(15000)
  expect(await pending).toEqual({ ok: true })
  expect(session.state.member).toEqual(nextMember)
  expect(session.state.status).toBe('authenticated')
  expect(fetcher).toHaveBeenCalledTimes(1)
})

it('does not refresh or clear a member for an explicitly cancelled 401 request', async () => {
  const fetcher = vi
    .fn()
    .mockRejectedValue(new Error('Unexpected synthetic request'))
  vi.stubGlobal('fetch', fetcher)
  const session = createAuthSession(pinia)
  session.accept(tokens())
  vi.spyOn(session.api, 'me').mockRejectedValue(
    new AppError('REQUEST_CANCELLED', 401),
  )
  const refresh = vi.spyOn(session.api, 'refresh')
  const result = await observe(session.loadMember())
  expect(result.ok).toBe(false)
  if (!result.ok)
    expect(result.error).toMatchObject({
      code: 'REQUEST_CANCELLED',
      status: 401,
    })
  expect(refresh).not.toHaveBeenCalled()
  expect(fetcher).not.toHaveBeenCalled()
  expect(session.state.member).toEqual(member)
  expect(session.state.status).toBe('authenticated')
})
