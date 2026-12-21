import type { AuthSession } from '@/features/auth/stores/session'
import { AppError, record, request } from '@/lib/http'

export type OrderTerms = {
  symbol: string
  side: 'BUY' | 'SELL'
  orderType: 'LIMIT' | 'MARKET'
  limitPrice: string | null
}
type PricedOrder = OrderTerms & { accountId: string; referencePrice: string }
export type OrderCapacity = PricedOrder & {
  availableAmount: string
  availableQuantity: string
  fetchedAt: string
}
export type OrderDraft = PricedOrder & {
  version: 1
  status: 'DRAFT'
  draftId: string
  quantity: string
  estimatedAmount: string
  createdAt: string
  expiresAt: string
}

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const positive = (x: unknown): x is string =>
  typeof x === 'string' && /^[1-9]\d{0,11}$/.test(x)
const id = (x: unknown): x is string => typeof x === 'string' && uuid.test(x)

function invalid(): never {
  throw new AppError('INVALID_RESPONSE', 200)
}

function instant(x: unknown) {
  if (
    typeof x !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(x) ||
    !Number.isFinite(Date.parse(x)) ||
    new Date(x).toISOString().slice(0, 19) !== x.slice(0, 19)
  )
    invalid()
  return x
}

function termsOf(row: Record<string, unknown>, input = false): OrderTerms {
  const { symbol, side, orderType, limitPrice } = row
  if (
    typeof symbol !== 'string' ||
    !/^\d{6}$/.test(symbol) ||
    (side !== 'BUY' && side !== 'SELL') ||
    !(
      (orderType === 'LIMIT' && positive(limitPrice)) ||
      (orderType === 'MARKET' && limitPrice === null)
    )
  ) {
    if (input) throw new AppError('ORDER_INVALID_INPUT')
    invalid()
  }
  return { symbol, side, orderType, limitPrice }
}

function priced(
  row: Record<string, unknown>,
  accountId: string,
  expected?: OrderTerms,
): PricedOrder {
  const terms = termsOf(row)
  const price = row.referencePrice
  if (
    row.accountId !== accountId ||
    !positive(price) ||
    (terms.orderType === 'LIMIT' && terms.limitPrice !== price) ||
    (expected &&
      (terms.symbol !== expected.symbol ||
        terms.side !== expected.side ||
        terms.orderType !== expected.orderType ||
        terms.limitPrice !== expected.limitPrice))
  )
    invalid()
  return { ...terms, accountId, referencePrice: price }
}

function draftOf(
  value: unknown,
  accountId: string,
  expected?: OrderTerms,
): OrderDraft {
  const row = record(value) ?? invalid()
  const base = priced(row, accountId, expected)
  const { draftId, quantity, estimatedAmount } = row
  const createdAt = instant(row.createdAt)
  const expiresAt = instant(row.expiresAt)
  if (
    !id(draftId) ||
    row.version !== 1 ||
    row.status !== 'DRAFT' ||
    !positive(quantity) ||
    estimatedAmount !==
      (BigInt(quantity) * BigInt(base.referencePrice)).toString() ||
    Date.parse(expiresAt) <= Date.parse(createdAt)
  )
    invalid()
  return {
    ...base,
    version: 1,
    status: 'DRAFT',
    draftId,
    quantity,
    estimatedAmount,
    createdAt,
    expiresAt,
  }
}

function endpoint(accountId: string) {
  if (!id(accountId)) throw new AppError('INVALID_ENDPOINT')
  return '/api/v1/accounts/' + accountId
}

async function read(auth: AuthSession, path: string, signal: AbortSignal) {
  let result: unknown
  await auth.readPrivate(
    (token) =>
      request(path, {
        headers: { Authorization: 'Bearer ' + token },
        signal,
        timeoutMs: 32000,
      }),
    (value) => {
      result = value
    },
  )
  if (result === undefined) throw new AppError('SESSION_CHANGED')
  return result
}

export async function getCapacity(
  auth: AuthSession,
  accountId: string,
  terms: OrderTerms,
  signal: AbortSignal,
): Promise<OrderCapacity> {
  const expected = termsOf(terms, true)
  const { symbol, side, orderType, limitPrice } = expected
  const query = new URLSearchParams({ symbol, side, orderType })
  if (limitPrice !== null) query.set('limitPrice', limitPrice)
  const path = endpoint(accountId) + '/order-capacity?' + query
  const row = record(await read(auth, path, signal)) ?? invalid()
  const base = priced(row, accountId, expected)
  const { availableAmount, availableQuantity } = row
  if (
    typeof availableAmount !== 'string' ||
    !/^(0|[1-9]\d{0,29})$/.test(availableAmount) ||
    typeof availableQuantity !== 'string' ||
    !/^(0|[1-9]\d{0,17})$/.test(availableQuantity)
  )
    invalid()
  const amount = BigInt(base.referencePrice) * BigInt(availableQuantity)
  if (
    amount > BigInt(availableAmount) ||
    (side === 'SELL' && amount !== BigInt(availableAmount))
  )
    invalid()
  return {
    ...base,
    availableAmount,
    availableQuantity,
    fetchedAt: instant(row.fetchedAt),
  }
}

export async function createDraft(
  auth: AuthSession,
  accountId: string,
  terms: OrderTerms,
  quantity: string,
  key: string,
  signal: AbortSignal,
): Promise<OrderDraft> {
  const path = endpoint(accountId) + '/order-drafts'
  const expected = termsOf(terms, true)
  if (!positive(quantity) || !id(key)) throw new AppError('ORDER_INVALID_INPUT')
  const value = await auth.writePrivate((token, csrf) =>
    request(path, {
      method: 'POST',
      signal,
      timeoutMs: 32000,
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': csrf,
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        ...expected,
        limitPrice: expected.limitPrice ?? undefined,
        quantity,
      }),
    }),
  )
  const draft = draftOf(value, accountId, expected)
  if (draft.quantity !== quantity) invalid()
  return draft
}

export async function getDraft(
  auth: AuthSession,
  accountId: string,
  draftId: string,
  signal: AbortSignal,
): Promise<OrderDraft> {
  if (!id(draftId)) throw new AppError('INVALID_ENDPOINT')
  const value = await read(
    auth,
    endpoint(accountId) + '/order-drafts/' + draftId,
    signal,
  )
  const draft = draftOf(value, accountId)
  if (draft.draftId !== draftId) invalid()
  return draft
}
