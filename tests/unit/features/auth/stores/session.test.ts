import { afterEach, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createAuthSession } from '@/features/auth/stores/session'
import { AppError } from '@/lib/http'
import type { Tokens } from '@/features/auth/api/auth'
const member = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'test@example.com',
  displayName: '회원',
  investmentProfileConsent: false,
}
const nextMember = {
  ...member,
  id: '10000000-0000-4000-8000-000000000002',
  email: 'next@example.com',
  displayName: '다음 회원',
}
const tokens = (value = member): Tokens => ({
  accessToken: 'fixture-access-token',
  expiresAt: '2099-01-01T00:00:00Z',
  member: value,
})
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
function locks() {
  vi.stubGlobal('navigator', {
    locks: {
      request: vi.fn((_name: string, work: () => unknown) =>
        Promise.resolve().then(work),
      ),
    },
  })
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
it('keeps the access token out of Vue state and browser persistent storage', () => {
  const save = vi.spyOn(Storage.prototype, 'setItem')
  const session = createAuthSession()
  session.accept(tokens())
  expect(JSON.stringify(session.state)).not.toContain('fixture-access-token')
  expect(save).not.toHaveBeenCalled()
  session.dispose()
  expect(session.state.member).toBeNull()
})
it('shares one controller within a Pinia without sharing accounts across Pinia instances', () => {
  const firstPinia = createPinia()
  const secondPinia = createPinia()
  const first = createAuthSession(firstPinia)
  const second = createAuthSession(secondPinia)
  expect(createAuthSession(firstPinia)).toBe(first)
  expect(second).not.toBe(first)
  first.accept(tokens())
  second.accept(tokens(nextMember))
  first.dispose()
  expect(first.state.member).toBeNull()
  expect(second.state.member).toEqual(nextMember)
  expect(secondPinia.state.value['auth-session']).toMatchObject({
    member: nextMember,
    status: 'authenticated',
  })
  second.dispose()
})
it('never exposes passwords or tokens through Pinia state or instrumented action arguments', async () => {
  const pinia = createPinia()
  const action = vi.fn()
  pinia.use(({ store }) => {
    store.$onAction(action)
  })
  const app = createApp({})
  app.use(pinia)
  const save = vi.spyOn(Storage.prototype, 'setItem')
  const session = createAuthSession(pinia)
  const password = 'fixture-private-password'
  vi.spyOn(session.api, 'passwordLogin').mockResolvedValue(tokens())
  await session.passwordLogin(member.email, password)
  expect(pinia.state.value['auth-session']).toEqual({
    member,
    security: null,
    status: 'authenticated',
  })
  const serialized = JSON.stringify(pinia.state.value)
  expect(serialized).not.toContain('fixture-access-token')
  expect(serialized).not.toContain(password)
  expect(action).not.toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
  session.dispose()
  expect(pinia.state.value['auth-session']).toEqual({
    member: null,
    security: null,
    status: 'anonymous',
  })
})
it('drops an in-flight password login after disposing its Pinia-bound session', async () => {
  const pinia = createPinia()
  const session = createAuthSession(pinia)
  const pending = deferred<Tokens>()
  vi.spyOn(session.api, 'passwordLogin').mockReturnValue(pending.promise)
  const login = session.passwordLogin(member.email, 'fixture-password')
  session.dispose()
  pending.resolve(tokens())
  await expect(login).rejects.toMatchObject({ status: 401 })
  expect(pinia.state.value['auth-session']).toMatchObject({
    member: null,
    security: null,
    status: 'anonymous',
  })
})
it('drops a late member response after refresh and logout', async () => {
  locks()
  const session = createAuthSession()
  session.accept(tokens())
  const late = deferred<typeof member>()
  const me = vi
    .spyOn(session.api, 'me')
    .mockRejectedValueOnce(new AppError('ACCESS_TOKEN_INVALID', 401))
    .mockImplementationOnce(() => late.promise)
  vi.spyOn(session.api, 'refresh').mockResolvedValue(tokens())
  vi.spyOn(session.api, 'logout').mockResolvedValue(undefined)
  const loading = session.loadMember()
  await vi.waitFor(() => expect(me).toHaveBeenCalledTimes(2))
  await session.logout()
  late.resolve(member)
  await loading
  expect(session.state).toMatchObject({
    member: null,
    security: null,
    status: 'anonymous',
  })
})
it('does not replace a newer account with a late refreshed member response', async () => {
  locks()
  const session = createAuthSession()
  session.accept(tokens())
  const late = deferred<typeof member>()
  const me = vi
    .spyOn(session.api, 'me')
    .mockRejectedValueOnce(new AppError('ACCESS_TOKEN_INVALID', 401))
    .mockImplementationOnce(() => late.promise)
  vi.spyOn(session.api, 'refresh').mockResolvedValue(tokens())
  const loading = session.loadMember()
  await vi.waitFor(() => expect(me).toHaveBeenCalledTimes(2))
  session.accept(tokens(nextMember))
  late.resolve(member)
  await loading
  expect(session.state.member).toEqual(nextMember)
})
it('clears member and security when refresh confirms expiration', async () => {
  locks()
  const session = createAuthSession()
  session.accept(tokens())
  vi.spyOn(session.api, 'security').mockResolvedValue({
    passkeyRegistered: true,
    passwordEnabled: true,
  })
  await session.loadSecurity()
  vi.spyOn(session.api, 'me').mockRejectedValueOnce(
    new AppError('ACCESS_TOKEN_INVALID', 401),
  )
  vi.spyOn(session.api, 'refresh').mockRejectedValueOnce(
    new AppError('REFRESH_TOKEN_INVALID', 401),
  )
  await expect(session.loadMember()).rejects.toMatchObject({ status: 401 })
  expect(session.state).toMatchObject({
    member: null,
    security: null,
    status: 'anonymous',
  })
})
it('clears the session when the member retry also returns unauthorized', async () => {
  locks()
  const session = createAuthSession()
  session.accept(tokens())
  vi.spyOn(session.api, 'me').mockRejectedValue(
    new AppError('ACCESS_TOKEN_INVALID', 401),
  )
  vi.spyOn(session.api, 'refresh').mockResolvedValue(tokens())
  await expect(session.loadMember()).rejects.toMatchObject({ status: 401 })
  expect(session.state).toMatchObject({
    member: null,
    security: null,
    status: 'anonymous',
  })
})
it('does not refresh a newer account because an old request returned unauthorized', async () => {
  locks()
  const session = createAuthSession()
  session.accept(tokens())
  const late = deferred<typeof member>()
  vi.spyOn(session.api, 'me').mockImplementationOnce(() => late.promise)
  const refresh = vi
    .spyOn(session.api, 'refresh')
    .mockResolvedValue(tokens(nextMember))
  const loading = session.loadMember()
  session.accept(tokens(nextMember))
  late.reject(new AppError('ACCESS_TOKEN_INVALID', 401))
  await loading
  expect(refresh).not.toHaveBeenCalled()
  expect(session.state.member).toEqual(nextMember)
})
it('does not let an old restore failure clear a newer login', async () => {
  locks()
  const session = createAuthSession()
  const pending = deferred<Tokens>()
  const refresh = vi
    .spyOn(session.api, 'refresh')
    .mockImplementationOnce(() => pending.promise)
  const restoring = session.restore()
  await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
  session.accept(tokens(nextMember))
  pending.reject(new AppError('REFRESH_TOKEN_INVALID', 401))
  await restoring
  expect(session.state.member).toEqual(nextMember)
  expect(session.state.status).toBe('authenticated')
})
it('does not wait for push cleanup and invalidates it on the next login', async () => {
  const session = createAuthSession()
  session.accept(tokens())
  const pending = deferred<void>()
  const logout = vi.spyOn(session.api, 'logout').mockResolvedValue(undefined)
  vi.spyOn(session.api, 'csrfToken').mockResolvedValue('csrf')
  const cleanup = vi.fn<
    (context: { isCurrent: () => boolean }) => Promise<void>
  >(() => pending.promise)
  const done = session.logout(cleanup)
  expect(session.state.member).toBeNull()
  expect(logout).toHaveBeenCalledOnce()
  await done
  const context = cleanup.mock.calls[0]![0]
  expect(context.isCurrent()).toBe(true)
  session.accept(tokens())
  expect(context.isCurrent()).toBe(false)
  pending.resolve()
})
it('hides member information immediately while logout is still pending', async () => {
  const session = createAuthSession()
  session.accept(tokens())
  const pending = deferred<void>()
  vi.spyOn(session.api, 'logout').mockImplementationOnce(() => pending.promise)
  const signingOut = session.logout()
  try {
    expect(session.state).toMatchObject({
      member: null,
      security: null,
      status: 'anonymous',
    })
  } finally {
    pending.resolve()
    await signingOut
  }
})
it('keeps a temporary refresh outage distinct from confirmed expiration', async () => {
  locks()
  const session = createAuthSession()
  session.accept(tokens())
  vi.spyOn(session.api, 'me').mockRejectedValueOnce(
    new AppError('ACCESS_TOKEN_INVALID', 401),
  )
  vi.spyOn(session.api, 'refresh').mockRejectedValueOnce(
    new AppError('AUTH_SERVICE_UNAVAILABLE', 503),
  )
  await expect(session.loadMember()).rejects.toMatchObject({ status: 503 })
  expect(session.state.member).toEqual(member)
})
it('shares refresh for concurrent private reads in the same generation', async () => {
  locks()
  const session = createAuthSession()
  session.accept(tokens())
  const pending = deferred<Tokens>()
  vi.spyOn(session.api, 'me')
    .mockRejectedValueOnce(new AppError('ACCESS_TOKEN_INVALID', 401))
    .mockRejectedValueOnce(new AppError('ACCESS_TOKEN_INVALID', 401))
    .mockResolvedValue(member)
  const refresh = vi
    .spyOn(session.api, 'refresh')
    .mockImplementationOnce(() => pending.promise)
  const reads = [session.loadMember(), session.loadMember()]
  await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
  pending.resolve(tokens())
  await Promise.all(reads)
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(session.state.member).toEqual(member)
})

it('retries session restoration after a network failure', async () => {
  locks()
  const session = createAuthSession()
  vi.spyOn(session.api, 'refresh')
    .mockRejectedValueOnce(new AppError('NETWORK_ERROR'))
    .mockResolvedValueOnce(tokens())
  await expect(session.restore()).rejects.toMatchObject({
    code: 'NETWORK_ERROR',
  })
  await session.restore()
  expect(session.state.member?.id).toBe(member.id)
})
