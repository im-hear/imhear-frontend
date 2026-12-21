import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAuthApi, parseTokens } from '@/features/auth/api/auth'
import { AppError } from '@/lib/http'
const member = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'test@example.com',
  displayName: '회원',
  investmentProfileConsent: false,
}
const tokens = {
  tokenType: 'Bearer',
  accessToken: 'header.payload.signature',
  expiresAt: '2026-12-17T23:00:00Z',
  member,
}
const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
afterEach(() => vi.unstubAllGlobals())
describe('passwordless API contract', () => {
  it('keeps the consent false and puts CSRF in a header with same-origin cookies', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response({ headerName: 'X-CSRF-TOKEN', token: 'csrf' }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 202 }))
    vi.stubGlobal('fetch', fetcher)
    await createAuthApi().email('test@example.com', 'SIGNUP')
    expect(fetcher).toHaveBeenCalledTimes(2)
    const sent = fetcher.mock.calls[1]?.[0] as Request
    expect(new URL(sent.url).pathname).toBe('/api/v1/auth/passkeys/email')
    expect(sent).toMatchObject({
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
    })
    expect(sent.headers.get('X-CSRF-TOKEN')).toBe('csrf')
    expect(await sent.clone().json()).toEqual({
      email: 'test@example.com',
      purpose: 'SIGNUP',
    })
  })
  it('normalizes server failures without rendering raw details or retrying writes', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response({ headerName: 'X-CSRF-TOKEN', token: 'csrf' }),
      )
      .mockResolvedValueOnce(
        response(
          { code: 'AUTH_SERVICE_UNAVAILABLE', detail: 'secret provider data' },
          503,
        ),
      )
    vi.stubGlobal('fetch', fetcher)
    await expect(
      createAuthApi().email('test@example.com', 'SIGNUP'),
    ).rejects.toMatchObject({
      code: 'AUTH_SERVICE_UNAVAILABLE',
      status: 503,
      message: 'AUTH_SERVICE_UNAVAILABLE',
    })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('requires a complete token response and validates optional consent', () => {
    expect(parseTokens(tokens).member.investmentProfileConsent).toBe(false)
    expect(() => parseTokens({ ...tokens, accessToken: 'not-a-jwt' })).toThrow(
      AppError,
    )
    expect(() =>
      parseTokens({
        ...tokens,
        member: { ...member, investmentProfileConsent: 'true' },
      }),
    ).toThrow(AppError)
  })
  it('rejects malformed recovery codes instead of presenting a completed enrollment', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          response({ headerName: 'X-CSRF-TOKEN', token: 'csrf' }),
        )
        .mockResolvedValueOnce(
          response({ authentication: tokens, recoveryCodes: ['bad-code'] }),
        ),
    )
    await expect(
      createAuthApi().enroll('A'.repeat(43), {}),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })
})

it('completes password signup without a passkey ceremony or recovery-code response', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      response({ headerName: 'X-CSRF-TOKEN', token: 'csrf' }),
    )
    .mockResolvedValueOnce(response(tokens))
  vi.stubGlobal('fetch', fetcher)
  const data = await createAuthApi().signupPassword({
    verificationId: 'A'.repeat(43),
    password: '12345678',
    displayName: null,
    termsAccepted: true,
    privacyAccepted: true,
    investmentProfileConsent: false,
  })
  expect(data.member).toEqual(member)
  expect(new URL((fetcher.mock.calls[1]?.[0] as Request).url).pathname).toBe(
    '/api/v1/auth/password/signup',
  )
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('refreshes CSRF only on the next explicit action and never repeats a rejected write automatically', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      response({ headerName: 'X-CSRF-TOKEN', token: 'first' }),
    )
    .mockResolvedValueOnce(response({ code: 'CSRF_REJECTED' }, 403))
    .mockResolvedValueOnce(
      response({ headerName: 'X-CSRF-TOKEN', token: 'second' }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 202 }))
  vi.stubGlobal('fetch', fetcher)
  const api = createAuthApi()
  await expect(api.email('test@example.com', 'SIGNUP')).rejects.toMatchObject({
    code: 'CSRF_REJECTED',
  })
  expect(fetcher).toHaveBeenCalledTimes(2)
  await api.email('test@example.com', 'SIGNUP')
  expect(
    (fetcher.mock.calls[3]?.[0] as Request).headers.get('X-CSRF-TOKEN'),
  ).toBe('second')
  expect(fetcher).toHaveBeenCalledTimes(4)
})
it('rejects a string passkey status instead of unlocking account UI', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        response({ passkeyRegistered: 'true', passwordEnabled: true }),
      ),
  )
  await expect(createAuthApi().security('test-access')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  })
})

it.each([true, false, undefined])(
  'parses the verified signup status %s without guessing a truthy value',
  async (alreadyRegistered) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        response({
          purpose: 'SIGNUP',
          verificationId: 'A'.repeat(43),
          email: 'test@example.com',
          alreadyRegistered,
        }),
      ),
    )
    expect((await createAuthApi().flow()).alreadyRegistered).toBe(
      alreadyRegistered === true,
    )
  },
)
it('rejects malformed existing-account status', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValueOnce(
      response({
        purpose: 'SIGNUP',
        verificationId: 'A'.repeat(43),
        email: 'test@example.com',
        alreadyRegistered: 'false',
      }),
    ),
  )
  await expect(createAuthApi().flow()).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  })
})

it('reads the current CSRF cookie before every explicit write across tab rotations', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      response({ headerName: 'X-CSRF-TOKEN', token: 'before' }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 202 }))
    .mockResolvedValueOnce(
      response({ headerName: 'X-CSRF-TOKEN', token: 'after' }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 202 }))
  vi.stubGlobal('fetch', fetcher)
  const api = createAuthApi()
  await api.email('test@example.com', 'SIGNUP')
  await api.email('next@example.com', 'SIGNUP')
  expect(
    (fetcher.mock.calls[1]?.[0] as Request).headers.get('X-CSRF-TOKEN'),
  ).toBe('before')
  expect(
    (fetcher.mock.calls[3]?.[0] as Request).headers.get('X-CSRF-TOKEN'),
  ).toBe('after')
  expect(fetcher).toHaveBeenCalledTimes(4)
})
