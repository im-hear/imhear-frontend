import { afterEach, expect, it, vi } from 'vitest'
import { createAuthSession } from './session'
const member = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'test@example.com',
  displayName: '회원',
  investmentProfileConsent: false,
}
afterEach(() => vi.unstubAllGlobals())
it('keeps the access token out of Vue state and browser persistent storage', () => {
  const save = vi.spyOn(Storage.prototype, 'setItem')
  const session = createAuthSession()
  session.accept({
    accessToken: 'secret-access',
    expiresAt: '2026-12-17T23:00:00Z',
    member,
  })
  expect(JSON.stringify(session.state)).not.toContain('secret-access')
  expect(save).not.toHaveBeenCalled()
  session.dispose()
  expect(session.state.member).toBeNull()
  save.mockRestore()
})
