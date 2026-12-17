import { AppError, record, request } from '../../../shared/api/http'
export type Member = {
  id: string
  email: string
  displayName: string
  investmentProfileConsent: boolean
}
export type Tokens = { accessToken: string; expiresAt: string; member: Member }
export type Flow = { purpose: 'SIGNUP' | 'RECOVER'; email: string }
export type Ceremony = {
  ceremonyId: string
  publicKey: Record<string, unknown>
}
export function parseMember(value: unknown): Member {
  const data = record(value)
  if (
    !data ||
    typeof data.id !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(data.id) ||
    typeof data.email !== 'string' ||
    data.email.length > 254 ||
    typeof data.displayName !== 'string' ||
    typeof data.investmentProfileConsent !== 'boolean'
  )
    throw new AppError('INVALID_RESPONSE')
  return {
    id: data.id,
    email: data.email,
    displayName: data.displayName,
    investmentProfileConsent: data.investmentProfileConsent,
  }
}
export function parseTokens(value: unknown): Tokens {
  const data = record(value)
  if (
    !data ||
    typeof data.accessToken !== 'string' ||
    data.accessToken.length > 4096 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(
      data.accessToken,
    ) ||
    data.tokenType !== 'Bearer' ||
    typeof data.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(data.expiresAt))
  )
    throw new AppError('INVALID_RESPONSE')
  return {
    accessToken: data.accessToken,
    expiresAt: data.expiresAt,
    member: parseMember(data.member),
  }
}
export function createAuthApi() {
  let csrf: Promise<string> | undefined
  const csrfToken = () =>
    (csrf ??= request('/api/v1/auth/csrf')
      .then((value) => {
        const data = record(value)
        if (
          !data ||
          data.headerName !== 'X-CSRF-TOKEN' ||
          typeof data.token !== 'string' ||
          data.token.length > 512
        )
          throw new AppError('INVALID_RESPONSE')
        return data.token
      })
      .catch((error) => {
        csrf = undefined
        throw error
      }))
  async function post(path: string, body: unknown = {}) {
    return request('/api/v1/auth' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': await csrfToken(),
      },
      body: JSON.stringify(body),
    })
  }
  async function ceremony(path: string, body?: unknown): Promise<Ceremony> {
    const data = record(await post(path, body))
    if (
      !data ||
      typeof data.ceremonyId !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(data.ceremonyId) ||
      !record(data.publicKey)
    )
      throw new AppError('INVALID_RESPONSE')
    return {
      ceremonyId: data.ceremonyId,
      publicKey: data.publicKey as Record<string, unknown>,
    }
  }
  function flow(value: unknown): Flow {
    const data = record(value)
    if (
      !data ||
      !['SIGNUP', 'RECOVER'].includes(String(data.purpose)) ||
      typeof data.email !== 'string'
    )
      throw new AppError('INVALID_RESPONSE')
    return { purpose: data.purpose as Flow['purpose'], email: data.email }
  }
  return {
    clearCsrf() {
      csrf = undefined
    },
    email(email: string, purpose: Flow['purpose']) {
      return post('/passkeys/email', { email, purpose })
    },
    async confirm(token: string) {
      return flow(await post('/passkeys/email/confirm', { token }))
    },
    async flow() {
      return flow(await request('/api/v1/auth/passkeys/flow'))
    },
    signupOptions(body: {
      displayName: string | null
      termsAccepted: boolean
      privacyAccepted: boolean
      investmentProfileConsent: boolean
    }) {
      return ceremony('/passkeys/signup/options', body)
    },
    recoverOptions(recoveryCode: string) {
      return ceremony('/passkeys/recover/options', { recoveryCode })
    },
    loginOptions() {
      return ceremony('/passkeys/login/options')
    },
    async enroll(ceremonyId: string, credential: unknown) {
      const data = record(
        await post('/passkeys/register', { ceremonyId, credential }),
      )
      csrf = undefined
      if (
        !data ||
        !Array.isArray(data.recoveryCodes) ||
        data.recoveryCodes.length !== 8 ||
        !data.recoveryCodes.every(
          (value) =>
            typeof value === 'string' &&
            /^[a-f0-9]{4}(?:-[a-f0-9]{4}){7}$/.test(value),
        )
      )
        throw new AppError('INVALID_RESPONSE')
      return {
        tokens: parseTokens(data.authentication),
        recoveryCodes: data.recoveryCodes as string[],
      }
    },
    async login(ceremonyId: string, credential: unknown) {
      const data = await post('/passkeys/login', { ceremonyId, credential })
      csrf = undefined
      return parseTokens(data)
    },
    async refresh() {
      const data = await post('/refresh')
      csrf = undefined
      return parseTokens(data)
    },
    async logout() {
      await post('/logout')
      csrf = undefined
    },
    async me(accessToken: string) {
      return parseMember(
        await request('/api/v1/members/me', {
          headers: { Authorization: 'Bearer ' + accessToken },
        }),
      )
    },
  }
}
