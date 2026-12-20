import type { InjectionKey } from 'vue'
export type EmailProof = { token?: string }
export const emailProofKey: InjectionKey<EmailProof> = Symbol('email-proof')
export function readEmailProof(
  location: Pick<Location, 'pathname' | 'hash'>,
  history: Pick<History, 'replaceState' | 'state'>,
): EmailProof {
  if (location.pathname !== '/auth/confirm') return {}
  const match = /^#token=([A-Za-z0-9_-]{43})$/.exec(location.hash)
  // 라우터·낭독·진단 코드가 실행되기 전에 URL에서 이메일 비밀값을 제거한다.
  history.replaceState(history.state, '', '/auth/confirm')
  return match?.[1] ? { token: match[1] } : {}
}
