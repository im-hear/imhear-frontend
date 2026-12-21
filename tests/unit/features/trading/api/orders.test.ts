import { afterEach, expect, it, vi } from 'vitest'
import { createAuthSession } from '@/features/auth/stores/session'
import {
  createDraft,
  getCapacity,
  getDraft,
  type OrderTerms,
} from '@/features/trading/api/orders'

const accountId = '20000000-0000-4000-8000-000000000001'
const draftId = '30000000-0000-4000-8000-000000000002'
const key = '40000000-0000-4000-8000-000000000003'
const signal = new AbortController().signal
const terms: OrderTerms = {
  symbol: '005930',
  side: 'BUY',
  orderType: 'LIMIT',
  limitPrice: '70000',
}
const fetchedAt = '2026-12-21T05:30:00.123456Z'
const capacity = {
  accountId,
  ...terms,
  referencePrice: '70000',
  availableAmount: '200000',
  availableQuantity: '2',
  fetchedAt,
}
const draft = {
  accountId,
  ...terms,
  draftId,
  quantity: '2',
  referencePrice: '70000',
  estimatedAmount: '140000',
  status: 'DRAFT',
  version: 1,
  createdAt: fetchedAt,
  expiresAt: '2026-12-21T05:33:00Z',
}
const csrf = { headerName: 'X-CSRF-TOKEN', token: 'fixture' }
function setup() {
  const auth = createAuthSession()
  auth.accept({
    member: {
      id: key,
      email: 'test@example.com',
      displayName: '회원',
      investmentProfileConsent: false,
    },
    accessToken: 'fixture-access',
    expiresAt: '2099-01-01T00:00:00Z',
  })
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  return { auth, fetcher }
}
afterEach(() => vi.unstubAllGlobals())

it('omits market price from query, keeps zero sell capacity and drops extra fields', async () => {
  const { auth, fetcher } = setup()
  const market: OrderTerms = {
    ...terms,
    side: 'SELL',
    orderType: 'MARKET',
    limitPrice: null,
  }
  const value = {
    ...capacity,
    ...market,
    availableAmount: '0',
    availableQuantity: '0',
  }
  fetcher.mockResolvedValue(Response.json({ ...value, other: 'hidden' }))
  expect(await getCapacity(auth, accountId, market, signal)).toEqual(value)
  const req = fetcher.mock.calls[0]?.[0] as Request
  const url = new URL(req.url)
  expect(url.pathname).toBe('/api/v1/accounts/' + accountId + '/order-capacity')
  expect(Object.fromEntries(url.searchParams)).toEqual({
    symbol: '005930',
    side: 'SELL',
    orderType: 'MARKET',
  })
  expect(req.cache).toBe('no-store')
  expect(req.headers.get('Authorization')).toBe('Bearer fixture-access')
})
it.each([
  { accountId: key },
  { referencePrice: '70001' },
  { side: 'SELL' },
  { symbol: '000001' },
  { availableQuantity: 2 },
  { availableAmount: '1' },
  { fetchedAt: '2026-02-30T00:00:00Z' },
])('rejects inconsistent capacity %j', async (fields) => {
  const { auth, fetcher } = setup()
  fetcher.mockResolvedValue(Response.json({ ...capacity, ...fields }))
  await expect(
    getCapacity(auth, accountId, terms, signal),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})
it('posts only intended terms with CSRF and request UUID, then reads the same draft', async () => {
  const { auth, fetcher } = setup()
  fetcher
    .mockResolvedValueOnce(Response.json(csrf))
    .mockResolvedValueOnce(Response.json(draft))
    .mockResolvedValueOnce(Response.json(draft))
  expect(await createDraft(auth, accountId, terms, '2', key, signal)).toEqual(
    draft,
  )
  const req = fetcher.mock.calls[1]?.[0] as Request
  expect(req.method).toBe('POST')
  expect(req.headers.get('Idempotency-Key')).toBe(key)
  expect(req.headers.get('X-CSRF-TOKEN')).toBe('fixture')
  expect(req.headers.get('Authorization')).toBe('Bearer fixture-access')
  expect(await req.json()).toEqual({ ...terms, quantity: '2' })
  expect(await getDraft(auth, accountId, draftId, signal)).toEqual(draft)
  expect(new URL(fetcher.mock.calls[2]?.[0].url).pathname).toBe(
    '/api/v1/accounts/' + accountId + '/order-drafts/' + draftId,
  )
})
it('does not replay a failed POST on 401', async () => {
  const { auth, fetcher } = setup()
  fetcher
    .mockResolvedValueOnce(Response.json(csrf))
    .mockResolvedValueOnce(
      Response.json({ code: 'SESSION_EXPIRED' }, { status: 401 }),
    )
  await expect(
    createDraft(auth, accountId, terms, '2', key, signal),
  ).rejects.toMatchObject({ status: 401 })
  expect(auth.state.member).toBeNull()
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('prevents stale writes after logout while acquiring CSRF', async () => {
  const { auth, fetcher } = setup()
  fetcher.mockResolvedValue(Response.json(csrf))
  const pending = createDraft(auth, accountId, terms, '2', key, signal)
  auth.clearLocal()
  await expect(pending).rejects.toMatchObject({ code: 'SESSION_EXPIRED' })
  expect(fetcher).toHaveBeenCalledTimes(1)
})
it('refuses invalid terms and UUIDs before any request', async () => {
  const { auth, fetcher } = setup()
  await expect(
    createDraft(auth, accountId, terms, '0', key, signal),
  ).rejects.toMatchObject({ code: 'ORDER_INVALID_INPUT' })
  await expect(
    getCapacity(auth, accountId, { ...terms, orderType: 'MARKET' }, signal),
  ).rejects.toMatchObject({ code: 'ORDER_INVALID_INPUT' })
  await expect(
    getDraft(auth, accountId, '../balance', signal),
  ).rejects.toMatchObject({ code: 'INVALID_ENDPOINT' })
  expect(fetcher).not.toHaveBeenCalled()
})
it.each([
  { draftId: key },
  { accountId: key },
  { quantity: 2 },
  { estimatedAmount: '140001' },
  { status: 'EXECUTED' },
  { version: 2 },
  { expiresAt: fetchedAt },
])('refuses inconsistent draft %j', async (fields) => {
  const { auth, fetcher } = setup()
  fetcher.mockResolvedValue(Response.json({ ...draft, ...fields }))
  await expect(
    getDraft(auth, accountId, draftId, signal),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})
