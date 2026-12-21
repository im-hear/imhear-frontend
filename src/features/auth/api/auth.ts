import { AppError, record, request } from '@/lib/http'
export type Member = {
  id: string
  email: string
  displayName: string
  investmentProfileConsent: boolean
}
export type Tokens = { accessToken: string; expiresAt: string; member: Member }
export type Flow = {
  purpose: 'SIGNUP' | 'RECOVER' | 'PASSWORD_RESET'
  email: string
  verificationId: string
  alreadyRegistered?: boolean
}
export type Ceremony = {
  ceremonyId: string
  publicKey: Record<string, unknown>
}
export function parseCeremony(value: unknown): Ceremony {
  const data = record(value)
  const publicKey = record(data?.publicKey)
  if (
    typeof data?.ceremonyId !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(data.ceremonyId) ||
    !publicKey
  )
    throw new AppError('INVALID_RESPONSE')
  return { ceremonyId: data.ceremonyId, publicKey }
}
export function parseMember(value: unknown): Member {
  const data = record(value)
  if (
    !data ||
    typeof data.id !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
      data.id,
    ) ||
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
  function csrfToken() {
    if (csrf) return csrf
    // Share only the in-flight GET: another tab can rotate the cookie between writes.
    const flight = request('/api/v1/auth/csrf')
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
      .finally(() => {
        if (csrf === flight) csrf = undefined
      })
    csrf = flight
    return flight
  }
  async function post(path: string, body: unknown = {}) {
    return request('/api/v1/auth' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': await csrfToken(),
      },
      body: JSON.stringify(body),
    }).catch((error: unknown) => {
      if (error instanceof AppError && error.code === 'CSRF_REJECTED')
        csrf = undefined
      throw error
    })
  }
  async function ceremony(path: string, body?: unknown): Promise<Ceremony> {
    return parseCeremony(await post(path, body))
  }
  function flow(value: unknown): Flow {
    const data = record(value)
    if (
      !data ||
      !['SIGNUP', 'RECOVER', 'PASSWORD_RESET'].includes(String(data.purpose)) ||
      typeof data.email !== 'string' ||
      typeof data.verificationId !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(data.verificationId) ||
      (data.alreadyRegistered !== undefined &&
        typeof data.alreadyRegistered !== 'boolean')
    )
      throw new AppError('INVALID_RESPONSE')
    return {
      purpose: data.purpose as Flow['purpose'],
      email: data.email,
      alreadyRegistered: data.alreadyRegistered === true,
      verificationId: data.verificationId,
    }
  }
  async function privatePost(path: string, body: unknown, accessToken: string) {
    return request('/api/v1/members/security' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': await csrfToken(),
        Authorization: 'Bearer ' + accessToken,
      },
      body: JSON.stringify(body),
    }).catch((error: unknown) => {
      if (error instanceof AppError && error.code === 'CSRF_REJECTED')
        csrf = undefined
      throw error
    })
  }
  function enrollment(value: unknown) {
    const data = record(value)
    if (
      !data ||
      !Array.isArray(data.recoveryCodes) ||
      data.recoveryCodes.length !== 8 ||
      !data.recoveryCodes.every(
        (code) =>
          typeof code === 'string' &&
          /^[a-f0-9]{4}(?:-[a-f0-9]{4}){7}$/.test(code),
      )
    )
      throw new AppError('INVALID_RESPONSE')
    return {
      tokens: parseTokens(data.authentication),
      recoveryCodes: data.recoveryCodes as string[],
    }
  }
  return {
    csrfToken,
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
    async signupPassword(body: {
      verificationId: string
      password: string
      displayName: string | null
      termsAccepted: boolean
      privacyAccepted: boolean
      investmentProfileConsent: boolean
    }) {
      const data = await post('/password/signup', body)
      csrf = undefined
      return parseTokens(data)
    },
    async passwordLogin(email: string, password: string) {
      const data = await post('/password/login', { email, password })
      csrf = undefined
      return parseTokens(data)
    },
    async resetPassword(password: string, verificationId: string) {
      await post('/password/reset', { password, verificationId })
      csrf = undefined
    },
    async security(accessToken: string) {
      const data = record(
        await request('/api/v1/members/security/passkeys', {
          headers: { Authorization: 'Bearer ' + accessToken },
        }),
      )
      if (
        !data ||
        typeof data.passkeyRegistered !== 'boolean' ||
        typeof data.passwordEnabled !== 'boolean'
      )
        throw new AppError('INVALID_RESPONSE')
      return {
        passkeyRegistered: data.passkeyRegistered,
        passwordEnabled: data.passwordEnabled,
      }
    },
    async passkeyEnrollmentOptions(
      accessToken: string,
      password: string,
    ): Promise<Ceremony> {
      const data = record(
        await privatePost('/passkeys/options', { password }, accessToken),
      )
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
    },
    async attachPasskey(
      accessToken: string,
      ceremonyId: string,
      credential: unknown,
    ) {
      const data = await privatePost(
        '/passkeys/confirm',
        { ceremonyId, credential },
        accessToken,
      )
      csrf = undefined
      return parseTokens(data)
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
      const value = await post('/passkeys/register', { ceremonyId, credential })
      csrf = undefined
      return enrollment(value)
    },
    async recoveryCodeOptions(accessToken: string) {
      const value = record(
        await privatePost('/recovery-codes/options', {}, accessToken),
      )
      if (
        !value ||
        typeof value.ceremonyId !== 'string' ||
        !/^[A-Za-z0-9_-]{43}$/.test(value.ceremonyId) ||
        !record(value.publicKey)
      )
        throw new AppError('INVALID_RESPONSE')
      return {
        ceremonyId: value.ceremonyId,
        publicKey: value.publicKey as Record<string, unknown>,
      }
    },
    async renewCodes(
      accessToken: string,
      ceremonyId: string,
      credential: unknown,
    ) {
      const value = await privatePost(
        '/recovery-codes/confirm',
        { ceremonyId, credential },
        accessToken,
      )
      csrf = undefined
      return enrollment(value)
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
