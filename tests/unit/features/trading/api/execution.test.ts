import { it, expect, vi, afterEach } from 'vitest'
import { createAuthSession } from '@/features/auth/stores/session'
import { authenticatePasskey } from '@/features/auth/utils/webauthn'
import { AppError } from '@/lib/http'
import {
  approveAndExecute,
  getExecution,
  getPending,
} from '@/features/trading/api/execution'

vi.mock('@/features/auth/utils/webauthn', () => ({
  authenticatePasskey: vi.fn(),
}))
const account = '20000000-0000-4000-8000-000000000001'
const draft = '30000000-0000-4000-8000-000000000002'
const key = '40000000-0000-4000-8000-000000000003'
const confirmation = {
  ceremonyId: 'A'.repeat(43),
  publicKey: {
    userVerification: 'required',
    allowCredentials: [{ id: 'AQ', type: 'public-key' }],
  },
}
const credential = {
  type: 'public-key',
  id: 'AQ',
  response: { signature: 'AQ' },
}
const waiting = {
  draftId: draft,
  status: 'UNKNOWN',
  updatedAt: '2026-12-21T08:00:00.000123Z',
  orderNumber: null,
}
const csrf = (token: string) =>
  Response.json({ headerName: 'X-CSRF-TOKEN', token })
const session = {
  member: {
    id: key,
    email: 'demo@example.test',
    displayName: '회원',
    investmentProfileConsent: false,
  },
  accessToken: 'fixture',
  expiresAt: '2099-01-01T00:00:00Z',
}
function setup() {
  const auth = createAuthSession()
  auth.accept(session)
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  const controller = new AbortController()
  const signal = controller.signal
  const ready = vi.fn()
  vi.mocked(authenticatePasskey).mockReset().mockResolvedValue(credential)
  function start(options = confirmation) {
    network
      .mockResolvedValueOnce(csrf('start'))
      .mockResolvedValueOnce(Response.json(options))
      .mockResolvedValueOnce(csrf('fresh'))
    return approveAndExecute(auth, account, draft, key, signal, ready)
  }
  return { network, auth, controller, signal, ready, start }
}
afterEach(() => vi.unstubAllGlobals())

it('binds two CSRF-protected writes to one session and reads the pending 202 body', async () => {
  const { network, start, signal, ready } = setup()
  const result = start()
  network.mockResolvedValueOnce(
    Response.json({ ...waiting, extra: 'ignored' }, { status: 202 }),
  )
  await expect(result).resolves.toEqual(waiting)
  expect(authenticatePasskey).toHaveBeenCalledWith(confirmation, signal)
  expect(ready).toHaveBeenCalledOnce()
  expect(network).toHaveBeenCalledTimes(4)
  const options = network.mock.calls[1]![0] as Request
  const execute = network.mock.calls[3]![0] as Request
  const path = '/api/v1/accounts/' + account + '/order-drafts/' + draft
  expect(new URL(options.url).pathname).toBe(path + '/approval/options')
  expect(await options.text()).toBe('')
  expect(options.headers.get('Idempotency-Key')).toBeNull()
  expect(options.headers.get('X-CSRF-TOKEN')).toBe('start')
  expect(new URL(execute.url).pathname).toBe(path + '/execute')
  expect(execute.headers.get('X-CSRF-TOKEN')).toBe('fresh')
  expect(execute.headers.get('Authorization')).toBe('Bearer fixture')
  expect(execute.headers.get('Idempotency-Key')).toBe(key)
  expect(execute.cache).toBe('no-store')
  expect(await execute.json()).toEqual({
    ceremonyId: confirmation.ceremonyId,
    credential,
  })
})
it('refuses weakened verification before opening a passkey prompt', async () => {
  const { start, network } = setup()
  await expect(
    start({
      ...confirmation,
      publicKey: { ...confirmation.publicKey, userVerification: 'preferred' },
    }),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  expect(authenticatePasskey).not.toHaveBeenCalled()
  expect(network).toHaveBeenCalledTimes(2)
})
it.each(['renew', 'cancel', 'expire'])(
  'never sends execute on %s between options and dispatch',
  async (mode) => {
    const { auth, controller, network, ready, start } = setup()
    vi.mocked(authenticatePasskey).mockImplementationOnce(async () => {
      if (mode === 'renew') auth.accept(session)
      if (mode === 'cancel') controller.abort()
      return credential
    })
    ready.mockImplementation(() => {
      throw new AppError('ORDER_DRAFT_EXPIRED')
    })
    await expect(start()).rejects.toMatchObject({
      code: {
        renew: 'SESSION_EXPIRED',
        cancel: 'REQUEST_CANCELLED',
        expire: 'ORDER_DRAFT_EXPIRED',
      }[mode],
    })
    expect(network).toHaveBeenCalledTimes(mode === 'expire' ? 3 : 2)
  },
)
it.each([401, 409, 503])(
  'propagates HTTP %i without replay',
  async (status) => {
    const { network, start } = setup()
    const result = start()
    network.mockResolvedValueOnce(
      Response.json({ code: 'ORDER_ERROR', retryable: true }, { status }),
    )
    await expect(result).rejects.toMatchObject({ code: 'ORDER_ERROR', status })
    expect(network).toHaveBeenCalledTimes(4)
  },
)
it('keeps account-level absence distinct from unknown and accepted receipts', async () => {
  const { auth, network, signal } = setup()
  const accepted = { ...waiting, status: 'ACCEPTED', orderNumber: '000123' }
  network
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json(waiting))
    .mockResolvedValueOnce(Response.json(accepted))
  await expect(getPending(auth, account, signal)).resolves.toBeNull()
  await expect(getPending(auth, account, signal)).resolves.toEqual(waiting)
  await expect(getExecution(auth, account, draft, signal)).resolves.toEqual(
    accepted,
  )
})
it.each([
  { status: 'ACCEPTED' },
  { status: 'ACCEPTED', orderNumber: '0000' },
  { draftId: key },
  { failureCode: 'ORDER_DRAFT_EXPIRED' },
  { updatedAt: 'invalid' },
  { status: 'FILLED' },
])('refuses an inconsistent receipt %j', async (fields) => {
  const { auth, network, signal } = setup()
  network.mockResolvedValueOnce(Response.json({ ...waiting, ...fields }))
  await expect(
    getExecution(auth, account, draft, signal),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})
