export type SocialProvider = 'kakao' | 'google'

export function socialLoginDestination(
  provider: SocialProvider,
  enabled: boolean,
): string | null {
  if (!enabled) return null
  return provider === 'kakao'
    ? '/oauth2/authorization/kakao'
    : '/oauth2/authorization/google'
}
