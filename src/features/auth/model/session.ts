import { inject, reactive, readonly, type InjectionKey } from 'vue'
import { createAuthApi, type Tokens, type Member } from '../api/auth'
import { authenticatePasskey, registerPasskey } from './webauthn'
import { AppError } from '../../../shared/api/http'
export function createAuthSession() {
  const api = createAuthApi()
  const state = reactive<{
    member: Member | null
    security: { passkeyRegistered: boolean; passwordEnabled: boolean } | null
    status: 'anonymous' | 'loading' | 'authenticated'
  }>({ member: null, security: null, status: 'anonymous' })
  // 앱 인스턴스가 소유한다. JWT는 Vue 상태·저장소·URL로 노출하지 않는다.
  let accessToken: string | undefined,
    refreshFlight: Promise<void> | undefined,
    restored = false,
    generation = 0
  function accept(tokens: Tokens) {
    generation++
    accessToken = tokens.accessToken
    state.security = null
    state.member = tokens.member
    state.status = 'authenticated'
    restored = true
  }
  function clear() {
    generation++
    accessToken = undefined
    state.member = null
    state.security = null
    state.status = 'anonymous'
  }
  async function refresh() {
    if (refreshFlight) return refreshFlight
    const current = generation
    // 여러 탭이 Refresh 쿠키를 동시에 회전하지 않도록 브라우저 공유 잠금을 사용한다.
    if (!navigator.locks) throw new AppError('SESSION_EXPIRED', 401)
    refreshFlight = navigator.locks
      .request('imhear-auth-refresh', async () => {
        const tokens = await api.refresh()
        if (current === generation) accept(tokens)
      })
      .then(() => undefined)
      .finally(() => {
        refreshFlight = undefined
      })
    return refreshFlight
  }
  return {
    api,
    state: readonly(state),
    accept,
    clearLocal() {
      clear()
      api.clearCsrf()
      restored = true
    },
    async passwordLogin(email: string, password: string) {
      const current = generation
      const result = await api.passwordLogin(email, password)
      if (current !== generation) throw new AppError('SESSION_EXPIRED', 401)
      accept(result)
    },
    async login() {
      const options = await api.loginOptions()
      accept(
        await api.login(options.ceremonyId, await authenticatePasskey(options)),
      )
    },
    async restore() {
      if (restored) return
      restored = true
      state.status = 'loading'
      try {
        await refresh()
      } catch (error) {
        clear()
        if (!(error instanceof AppError && error.status === 401)) throw error
      }
    },
    async loadMember() {
      if (!accessToken) {
        await this.restore()
        if (!accessToken) return
      }
      const current = generation
      try {
        const member = await api.me(accessToken)
        if (current === generation) state.member = member
      } catch (error) {
        if (!(error instanceof AppError && error.status === 401)) throw error
        await refresh()
        if (accessToken) state.member = await api.me(accessToken)
      }
    },
    async loadSecurity() {
      if (!accessToken) await this.restore()
      if (!accessToken) return
      const current = generation
      const security = await api.security(accessToken)
      if (current === generation) state.security = security
    },
    async addPasskey(password: string) {
      if (!accessToken) await this.restore()
      if (!accessToken) throw new AppError('AUTHENTICATION_REQUIRED', 401)
      const current = generation,
        token = accessToken
      const options = await api.passkeyEnrollmentOptions(token, password)
      const credential = await registerPasskey(options)
      const result = await api.attachPasskey(
        token,
        options.ceremonyId,
        credential,
      )
      if (current !== generation) throw new AppError('SESSION_EXPIRED', 401)
      accept(result)
      await this.loadSecurity()
    },
    async regenerateCodes() {
      if (!accessToken) await this.restore()
      if (!accessToken) throw new AppError('AUTHENTICATION_REQUIRED', 401)
      const current = accessToken
      const options = await api.recoveryCodeOptions(current)
      const credential = await authenticatePasskey(options)
      const result = await api.renewCodes(
        current,
        options.ceremonyId,
        credential,
      )
      accept(result.tokens)
      return result.recoveryCodes
    },
    async logout() {
      await api.logout()
      clear()
      restored = true
    },
    dispose() {
      clear()
      api.clearCsrf()
    },
  }
}
export type AuthSession = ReturnType<typeof createAuthSession>
export const authSessionKey: InjectionKey<AuthSession> = Symbol('auth-session')
export function useAuthSession(): AuthSession {
  const auth = inject(authSessionKey)
  if (!auth) throw new Error('Auth session provider is missing')
  return auth
}
