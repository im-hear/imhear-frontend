import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAuthApi, parseTokens } from './auth'
import { AppError } from '../../../shared/api/http'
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
    expect(fetcher.mock.calls[1]?.[0]).toBe('/api/v1/auth/passkeys/email')
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'X-CSRF-TOKEN': 'csrf' },
    })
    expect(JSON.parse(fetcher.mock.calls[1]?.[1].body)).toEqual({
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
