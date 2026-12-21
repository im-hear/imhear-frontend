import { parseCeremony } from '@/features/auth/api/auth'
import type { AuthSession } from '@/features/auth/stores/session'
import { authenticatePasskey } from '@/features/auth/utils/webauthn'
import { AppError, readJson, record, requestResponse } from '@/lib/http'

export type Execution = {
  draftId: string
  status: 'ACCEPTED' | 'REJECTED' | 'UNKNOWN' | 'SUBMITTING'
  orderNumber: string | null
  updatedAt: string
  failureCode?: string
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
function accountPath(accountId: string) {
  if (!uuid.test(accountId)) throw new AppError('INVALID_ENDPOINT')
  return '/api/v1/accounts/' + accountId
}
function draftPath(accountId: string, draftId: string) {
  if (!uuid.test(draftId)) throw new AppError('INVALID_ENDPOINT')
  return accountPath(accountId) + '/order-drafts/' + draftId
}

function receipt(value: unknown, expectedId?: string): Execution {
  const { draftId, status, orderNumber, updatedAt, failureCode } =
    record(value) ?? {}
  if (
    typeof draftId !== 'string' ||
    !uuid.test(draftId) ||
    (expectedId !== undefined && expectedId !== draftId) ||
    (status !== 'ACCEPTED' &&
      status !== 'REJECTED' &&
      status !== 'SUBMITTING' &&
      status !== 'UNKNOWN') ||
    (orderNumber !== null && typeof orderNumber !== 'string') ||
    (status === 'ACCEPTED'
      ? !orderNumber ||
        !/^\d{1,20}$/.test(orderNumber) ||
        /^0+$/.test(orderNumber)
      : orderNumber !== null) ||
    typeof updatedAt !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(updatedAt) ||
    !Number.isFinite(Date.parse(updatedAt)) ||
    new Date(updatedAt).toISOString().slice(0, 19) !== updatedAt.slice(0, 19) ||
    (failureCode !== undefined &&
      (status !== 'REJECTED' ||
        typeof failureCode !== 'string' ||
        !/^[A-Z][A-Z0-9_]{0,99}$/.test(failureCode)))
  )
    throw new AppError('INVALID_RESPONSE')
  return {
    draftId,
    status,
    orderNumber,
    updatedAt,
    ...(failureCode && { failureCode }),
  }
}
function pending(row: Execution) {
  return row.status === 'SUBMITTING' || row.status === 'UNKNOWN'
}

async function read(
  auth: AuthSession,
  path: string,
  signal: AbortSignal,
  draftId?: string,
) {
  let current: Execution | null | undefined
  await auth.readPrivate(
    async (token) => {
      const response = await requestResponse(path, {
        headers: { Authorization: 'Bearer ' + token },
        signal,
      })
      if (!draftId && response.status === 204) return null
      const row = receipt(await readJson(response), draftId)
      if (response.status !== 200 || (!draftId && !pending(row)))
        throw new AppError('INVALID_RESPONSE')
      return row
    },
    (value) => {
      current = value
    },
  )
  if (current === undefined) throw new AppError('SESSION_CHANGED')
  return current
}

export function getPending(
  auth: AuthSession,
  accountId: string,
  signal: AbortSignal,
): Promise<Execution | null> {
  return read(auth, accountPath(accountId) + '/pending-execution', signal)
}

export async function getExecution(
  auth: AuthSession,
  accountId: string,
  draftId: string,
  signal: AbortSignal,
): Promise<Execution> {
  const row = await read(
    auth,
    draftPath(accountId, draftId) + '/execution',
    signal,
    draftId,
  )
  if (!row) throw new AppError('INVALID_RESPONSE')
  return row
}

export async function approveAndExecute(
  auth: AuthSession,
  accountId: string,
  draftId: string,
  key: string,
  signal: AbortSignal,
  beforeSend: () => void,
): Promise<Execution> {
  const path = draftPath(accountId, draftId)
  if (!uuid.test(key)) throw new AppError('ORDER_INVALID_INPUT')
  return auth.writePrivate(async (token, csrf, assertCurrent) => {
    const ensureActive = () => {
      assertCurrent()
      if (signal.aborted) throw new AppError('REQUEST_CANCELLED')
    }
    ensureActive()
    const headers = { Authorization: 'Bearer ' + token, 'X-CSRF-TOKEN': csrf }
    const response = await requestResponse(path + '/approval/options', {
      method: 'POST',
      headers,
      signal,
    })
    const options = parseCeremony(await readJson(response))
    const { userVerification, allowCredentials } = options.publicKey
    if (
      response.status !== 200 ||
      userVerification !== 'required' ||
      !Array.isArray(allowCredentials) ||
      !allowCredentials.length
    )
      throw new AppError('INVALID_RESPONSE')
    ensureActive()
    const credential = await authenticatePasskey(options, signal)
    ensureActive()
    // 인증 대기 중 다른 탭에서 CSRF 쿠키가 바뀔 수 있다.
    const proof = JSON.stringify({ ceremonyId: options.ceremonyId, credential })
    const fresh = await auth.api.csrfToken()
    ensureActive()
    if (!fresh.trim()) throw new AppError('INVALID_RESPONSE')
    beforeSend()
    const result = await requestResponse(path + '/execute', {
      method: 'POST',
      headers: {
        ...headers,
        'X-CSRF-TOKEN': fresh,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: proof,
      signal,
      timeoutMs: 32000,
    })
    // 일반 request()와 달리 202에도 제출 상태가 들어 있다.
    const row = receipt(await readJson(result), draftId)
    if (result.status !== (pending(row) ? 202 : 200))
      throw new AppError('INVALID_RESPONSE')
    return row
  })
}
