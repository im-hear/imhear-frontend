import { describe, expect, it } from 'vitest'
import { socialLoginDestination } from '@/features/auth/utils/socialAuth'

describe('social login boundary', () => {
  it('does not start external authentication before server integration is enabled', () => {
    expect(socialLoginDestination('kakao', false)).toBeNull()
    expect(socialLoginDestination('google', false)).toBeNull()
  })

  it('only uses the fixed server authorization routes', () => {
    expect(socialLoginDestination('kakao', true)).toBe(
      '/oauth2/authorization/kakao',
    )
    expect(socialLoginDestination('google', true)).toBe(
      '/oauth2/authorization/google',
    )
  })
})
