import { afterEach, expect, it, vi } from 'vitest'
import { createAuthSession } from '@/features/auth/stores/session'
import {
  getOrderHistory,
  type HistoryRow,
} from '@/features/trading/api/history'

const accountId = '10000000-0000-4000-8000-000000000001'
const otherId = '20000000-0000-4000-8000-000000000002'
const session = {
  member: {
    id: otherId,
    email: 'demo@example.test',
    displayName: '회원',
    investmentProfileConsent: false,
  },
  accessToken: 'fixture',
  expiresAt: '2099-01-01T00:00:00Z',
}
const row: HistoryRow = {
  orderNumber: '0000123',
  symbol: '005930',
  side: 'BUY',
  quantity: 5,
  price: 70000,
  filledQuantity: 2,
  remainingQuantity: 3,
  status: 'PARTIAL',
}
const history = { accountId, date: '2028-02-29', orders: [row] }

function setup() {
  const auth = createAuthSession()
  auth.accept(session)
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  const controller = new AbortController()
  const read = (account = accountId) =>
    getOrderHistory(auth, account, controller.signal)
  return { auth, controller, network, read }
}
afterEach(() => vi.unstubAllGlobals())

it('reads KST order history privately and retains split fills in provider order', async () => {
  const { network, read } = setup()
  const orders = [
    row,
    { ...row, filledQuantity: 1, remainingQuantity: 2, status: 'UNCONFIRMED' },
    {
      ...row,
      orderNumber: '1000000',
      side: 'SELL',
      price: 0,
      filledQuantity: 5,
      remainingQuantity: 0,
      status: 'FILLED',
    },
    {
      ...row,
      orderNumber: '9999999',
      price: 9_999_999_999,
      quantity: 9_999_999_999,
      filledQuantity: 0,
      remainingQuantity: 9_999_999_999,
      status: 'OPEN',
    },
  ]
  network.mockResolvedValueOnce(
    Response.json({
      ...history,
      orders: orders.map((order) => ({ ...order, extra: true })),
      extra: true,
    }),
  )
  await expect(read()).resolves.toEqual({ ...history, orders })
  expect(network).toHaveBeenCalledOnce()
  const request = network.mock.calls[0]![0] as Request
  expect(request.method).toBe('GET')
  expect(new URL(request.url).pathname).toBe(
    '/api/v1/accounts/' + accountId + '/orders',
  )
  expect(new URL(request.url).search).toBe('')
  expect(request.headers.get('Authorization')).toBe('Bearer fixture')
  expect(request.cache).toBe('no-store')
})

it('accepts an explicit empty list', async () => {
  const { network, read } = setup()
  const empty = { ...history, orders: [] }
  network.mockResolvedValueOnce(Response.json(empty))
  await expect(read()).resolves.toEqual(empty)
})

it.each([
  { accountId: otherId },
  { date: '2026-02-29' },
  { date: '2026-13-01' },
  { date: '2026-12-21T00:00:00Z' },
  { orders: null },
  { orders: {} },
  { orders: [null] },
])('rejects invalid account, day or collection %#', async (invalid) => {
  const { network, read } = setup()
  network.mockResolvedValueOnce(Response.json({ ...history, ...invalid }))
  await expect(read()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it.each([
  { orderNumber: '0000000' },
  { orderNumber: '123456' },
  { orderNumber: '1234567X' },
  { orderNumber: 1234567 },
  { symbol: 'A005930' },
  { symbol: '12345X' },
  { side: 'sell' },
  { quantity: 0, filledQuantity: 0, remainingQuantity: 0, status: 'FILLED' },
  { quantity: 10_000_000_000, status: 'UNCONFIRMED' },
  { price: -1 },
  { price: '70000' },
  { price: 1.5 },
  { price: 10_000_000_000 },
  { price: Number.MAX_SAFE_INTEGER + 1 },
  { filledQuantity: -1 },
  { remainingQuantity: null },
  { filledQuantity: 3 },
  { remainingQuantity: 4 },
  { status: 'ACCEPTED' },
  { status: 'UNCONFIRMED' },
  { status: 'OPEN' },
  { status: 'FILLED' },
  { remainingQuantity: 0 },
  { filledQuantity: 0, remainingQuantity: 5 },
  { filledQuantity: 5, remainingQuantity: 0 },
])(
  'rejects the entire response on malformed or inconsistent row %#',
  async (invalid) => {
    const { network, read } = setup()
    network.mockResolvedValueOnce(
      Response.json({ ...history, orders: [row, { ...row, ...invalid }] }),
    )
    await expect(read()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  },
)

it.each([202, 204])(
  'rejects a non-history HTTP %i response',
  async (status) => {
    const { network, read } = setup()
    network.mockResolvedValueOnce(
      status === 204
        ? new Response(null, { status })
        : Response.json(history, { status }),
    )
    await expect(read()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status,
    })
  },
)

it('rejects invalid paths and cancelled reads without sending credentials', async () => {
  const { network, read, controller } = setup()
  await expect(read(accountId + '/..')).rejects.toMatchObject({
    code: 'INVALID_ENDPOINT',
  })
  controller.abort()
  await expect(read()).rejects.toMatchObject({ code: 'REQUEST_CANCELLED' })
  expect(network).not.toHaveBeenCalled()
})

it.each([403, 503])('propagates HTTP %i without retries', async (status) => {
  const { network, read } = setup()
  network.mockResolvedValueOnce(
    Response.json({ code: 'PAPER_ACCOUNT_DISABLED' }, { status }),
  )
  await expect(read()).rejects.toMatchObject({
    code: 'PAPER_ACCOUNT_DISABLED',
    status,
  })
  expect(network).toHaveBeenCalledOnce()
})

it.each([200, 401])(
  'discards an old HTTP %i response after session replacement',
  async (status) => {
    const { network, auth, read } = setup()
    network.mockImplementationOnce(async () => {
      auth.accept({ ...session, member: { ...session.member, id: accountId } })
      return Response.json(
        status === 200 ? history : { code: 'SESSION_EXPIRED' },
        { status },
      )
    })
    await expect(read()).rejects.toMatchObject({ code: 'SESSION_CHANGED' })
    expect(auth.state.member?.id).toBe(accountId)
    expect(network).toHaveBeenCalledOnce()
  },
)
