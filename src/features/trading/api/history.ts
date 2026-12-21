import type { AuthSession } from '@/features/auth/stores/session'
import { AppError, readJson, record, requestResponse } from '@/lib/http'

export type HistoryRow = {
  orderNumber: string
  symbol: string
  side: 'BUY' | 'SELL'
  quantity: number
  price: number
  filledQuantity: number
  remainingQuantity: number
  status: 'OPEN' | 'PARTIAL' | 'FILLED' | 'UNCONFIRMED'
}

export type OrderHistory = {
  accountId: string
  date: string
  orders: HistoryRow[]
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

function orderValue(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 9_999_999_999
  )
}

function expectedStatus(
  quantity: number,
  filled: number,
  remaining: number,
): HistoryRow['status'] {
  if (filled === quantity) return 'FILLED'
  if (remaining === quantity) return 'OPEN'
  if (filled > 0 && remaining > 0 && filled + remaining === quantity)
    return 'PARTIAL'
  return 'UNCONFIRMED'
}

function parseRow(value: unknown): HistoryRow {
  const {
    orderNumber,
    symbol,
    side,
    quantity,
    price,
    filledQuantity,
    remainingQuantity,
    status,
  } = record(value) ?? {}
  if (
    typeof orderNumber !== 'string' ||
    !/^\d{7}$/.test(orderNumber) ||
    orderNumber === '0000000' ||
    typeof symbol !== 'string' ||
    !/^\d{6}$/.test(symbol) ||
    (side !== 'BUY' && side !== 'SELL') ||
    !orderValue(quantity) ||
    quantity === 0 ||
    !orderValue(price) ||
    !orderValue(filledQuantity) ||
    !orderValue(remainingQuantity) ||
    filledQuantity + remainingQuantity > quantity
  )
    throw new AppError('INVALID_RESPONSE')
  const expected = expectedStatus(quantity, filledQuantity, remainingQuantity)
  if (status !== expected) throw new AppError('INVALID_RESPONSE')
  return {
    orderNumber,
    symbol,
    side,
    quantity,
    price,
    filledQuantity,
    remainingQuantity,
    status: expected,
  }
}

function parseHistory(value: unknown, accountId: string): OrderHistory {
  const history = record(value)
  const { date, orders } = history ?? {}
  // 한국 거래일을 기기의 로컬 날짜로 변환하지 않는다.
  if (
    history?.accountId !== accountId ||
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    !Array.isArray(orders) ||
    orders.length > 10_000
  )
    throw new AppError('INVALID_RESPONSE')
  // 분할 체결은 같은 주문번호로 여러 행이 올 수 있다.
  return { accountId, date, orders: orders.map(parseRow) }
}

export async function getOrderHistory(
  auth: AuthSession,
  accountId: string,
  signal: AbortSignal,
): Promise<OrderHistory> {
  if (typeof accountId !== 'string' || !uuid.test(accountId))
    throw new AppError('INVALID_ENDPOINT')
  let history: OrderHistory | undefined
  await auth.readPrivate(
    async (token) => {
      const response = await requestResponse(
        '/api/v1/accounts/' + accountId + '/orders',
        {
          headers: { Authorization: 'Bearer ' + token },
          timeoutMs: 32000,
          signal,
        },
      )
      const body = await readJson(response)
      if (response.status !== 200)
        throw new AppError('INVALID_RESPONSE', response.status)
      return parseHistory(body, accountId)
    },
    (value) => {
      history = value
    },
  )
  if (!history) throw new AppError('SESSION_CHANGED')
  return history
}
