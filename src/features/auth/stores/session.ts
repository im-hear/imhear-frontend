import { inject, readonly, type InjectionKey } from 'vue'
import { createPinia, defineStore, type Pinia } from 'pinia'
import {
  createAuthApi,
  type Tokens,
  type Member,
} from '@/features/auth/api/auth'
import {
  authenticatePasskey,
  registerPasskey,
} from '@/features/auth/utils/webauthn'
import { AppError } from '@/lib/http'

type RefreshFlight = {
  generation: number
  promise: Promise<number | undefined>
}
export type LogoutCleanup = (context: {
  token: string
  csrf: Promise<string | undefined>
  isCurrent: () => boolean
}) => Promise<void>
const unauthorized = (error: unknown) =>
  error instanceof AppError &&
  error.status === 401 &&
  error.code !== 'REQUEST_CANCELLED'

type AuthState = {
  member: Member | null
  security: { passkeyRegistered: boolean; passwordEnabled: boolean } | null
  status: 'anonymous' | 'loading' | 'authenticated'
}

// 인증값을 받는 메서드는 Pinia action/devtools에 노출하지 않는다.
const useAuthStateStore = defineStore('auth-session', {
  state: (): AuthState => ({
    member: null,
    security: null,
    status: 'anonymous',
  }),
})
const sessions = new WeakMap<Pinia, AuthSession>()

export function createAuthSession(pinia = createPinia()): AuthSession {
  const existing = sessions.get(pinia)
  if (existing) return existing
  const session = createSessionController(useAuthStateStore(pinia).$state)
  sessions.set(pinia, session)
  return session
}

function createSessionController(state: AuthState) {
  const api = createAuthApi()
  // 세대로 비동기 응답의 소유자를 구분한다. 인증 값은 영구 저장하지 않는다.
  let accessToken: string | undefined,
    refreshFlight: RefreshFlight | undefined,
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
  function clearLocal() {
    clear()
    api.clearCsrf()
    restored = true
  }
  function requireCurrent(current: number) {
    if (current !== generation) throw new AppError('SESSION_EXPIRED', 401)
  }
  async function refresh(): Promise<number | undefined> {
    if (refreshFlight?.generation === generation) return refreshFlight.promise
    const current = generation
    const flight: RefreshFlight = {
      generation: current,
      promise: Promise.resolve()
        .then(async () => {
          if (!navigator.locks) throw new AppError('SESSION_EXPIRED', 401)
          return navigator.locks.request('imhear-auth-refresh', async () => {
            if (current !== generation) return undefined
            const tokens = await api.refresh()
            if (current !== generation) return undefined
            accept(tokens)
            return generation
          })
        })
        .catch((error: unknown) => {
          // An old request must neither restore nor clear a newer account.
          if (current !== generation) return undefined
          if (unauthorized(error)) clearLocal()
          throw error
        })
        .finally(() => {
          if (refreshFlight === flight) refreshFlight = undefined
        }),
    }
    refreshFlight = flight
    return flight.promise
  }
  async function restore() {
    if (restored) {
      if (!accessToken && refreshFlight?.generation === generation) {
        try {
          await refreshFlight.promise
        } catch (error) {
          if (!unauthorized(error)) throw error
        }
      }
      return
    }
    restored = true
    state.status = 'loading'
    const current = generation
    try {
      await refresh()
    } catch (error) {
      if (current === generation) {
        clearLocal()
        // 세션 복구가 네트워크 오류로 실패했다면 다음 명시적 조회에서 다시 시도한다.
        restored = unauthorized(error)
      }
      if (!unauthorized(error)) throw error
    }
  }
  async function readPrivate<T>(
    read: (token: string) => Promise<T>,
    apply: (value: T) => void,
  ) {
    if (!accessToken) await restore()
    if (!accessToken) return
    const current = generation
    try {
      const value = await read(accessToken)
      if (current === generation) apply(value)
    } catch (error) {
      if (current !== generation) return
      if (!unauthorized(error)) throw error
      const refreshed = await refresh()
      if (refreshed === undefined || refreshed !== generation || !accessToken)
        return
      try {
        const value = await read(accessToken)
        if (refreshed === generation) apply(value)
      } catch (retryError) {
        if (refreshed !== generation) return
        if (unauthorized(retryError)) clearLocal()
        throw retryError
      }
    }
  }
  return {
    api,
    state: readonly(state),
    readPrivate,
    // 쓰기는 명시적인 사용자 요청 한 번만 전송한다. CSRF 대기 중 세션이 바뀌면 중단한다.
    async writePrivate<T>(
      write: (
        token: string,
        csrf: string,
        assertCurrent: () => void,
      ) => Promise<T>,
    ) {
      if (!accessToken) throw new AppError('AUTHENTICATION_REQUIRED', 401)
      const current = generation
      try {
        const csrf = await api.csrfToken()
        requireCurrent(current)
        if (!csrf.trim()) throw new AppError('INVALID_RESPONSE')
        const result = await write(accessToken, csrf, () =>
          requireCurrent(current),
        )
        requireCurrent(current)
        return result
      } catch (error) {
        requireCurrent(current)
        if (unauthorized(error)) clearLocal()
        throw error
      }
    },
    accept,
    clearLocal,
    restore,
    async passwordLogin(email: string, password: string) {
      const current = generation
      const result = await api.passwordLogin(email, password)
      requireCurrent(current)
      accept(result)
    },
    async login() {
      const current = generation
      const options = await api.loginOptions()
      requireCurrent(current)
      const credential = await authenticatePasskey(options)
      requireCurrent(current)
      const result = await api.login(options.ceremonyId, credential)
      requireCurrent(current)
      accept(result)
    },
    async loadMember() {
      await readPrivate(api.me, (member) => {
        state.member = member
      })
    },
    async loadSecurity() {
      await readPrivate(api.security, (security) => {
        state.security = security
      })
    },
    async addPasskey(password: string) {
      if (!accessToken) await restore()
      if (!accessToken) throw new AppError('AUTHENTICATION_REQUIRED', 401)
      const current = generation,
        token = accessToken
      const options = await api.passkeyEnrollmentOptions(token, password)
      requireCurrent(current)
      const credential = await registerPasskey(options)
      requireCurrent(current)
      const result = await api.attachPasskey(
        token,
        options.ceremonyId,
        credential,
      )
      requireCurrent(current)
      accept(result)
      await this.loadSecurity()
    },
    async regenerateCodes() {
      if (!accessToken) await restore()
      if (!accessToken) throw new AppError('AUTHENTICATION_REQUIRED', 401)
      const current = generation,
        token = accessToken
      const options = await api.recoveryCodeOptions(token)
      requireCurrent(current)
      const credential = await authenticatePasskey(options)
      requireCurrent(current)
      const result = await api.renewCodes(token, options.ceremonyId, credential)
      requireCurrent(current)
      accept(result.tokens)
      return result.recoveryCodes
    },
    async logout(cleanup?: LogoutCleanup) {
      const token = accessToken
      clearLocal()
      const current = generation
      const logout = api.logout()
      if (token && cleanup) {
        // 로그아웃과 진행 중인 CSRF 조회만 공유한다. 이전 세션의 정리는 재인증하지 않는다.
        const csrf = api.csrfToken().catch(() => undefined)
        const isCurrent = () => generation === current
        void Promise.resolve()
          .then(() => cleanup({ token, csrf, isCurrent }))
          .catch(() => undefined)
      }
      await logout
    },
    dispose() {
      clearLocal()
    },
  }
}
export type AuthSession = ReturnType<typeof createSessionController>
export const authSessionKey: InjectionKey<AuthSession> = Symbol('auth-session')
export function useAuthSession(): AuthSession {
  const auth = inject(authSessionKey)
  if (!auth) throw new Error('Auth session provider is missing')
  return auth
}
