import type { QuoteView } from '../api/market.api'

type MissingStatus = 'MISSING' | 'INVALID' | 'UNAVAILABLE' | 'NOT_APPLICABLE'
export type QuoteChange = {
  previousClose: string | null
  previousCloseDate?: string | null
  previousCloseStatus?: MissingStatus | 'AVAILABLE'
  changeAmount?: string | null
  changeRate?: string | null
  direction?: 'UP' | 'DOWN' | 'FLAT' | null
}

const korea = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function tradingDay(quote: QuoteView) {
  return quote.asOf && !quote.sample && quote.status !== 'future'
    ? korea.format(Date.parse(quote.asOf))
    : null
}

export function absent(previousCloseStatus: MissingStatus): QuoteChange {
  return {
    previousClose: null,
    previousCloseDate: null,
    changeAmount: null,
    changeRate: null,
    direction: null,
    previousCloseStatus,
  }
}

// Spring BigDecimal HALF_UP과 동일하게 절댓값을 0.01% 단위로 반올림한 뒤 부호를 붙인다.
export function calculateChange(price: string, previousClose: string) {
  const base = BigInt(previousClose)
  const delta = BigInt(price) - base
  const magnitude = delta < 0n ? -delta : delta
  const hundredths = (magnitude * 10000n + base / 2n) / base
  const sign = delta < 0n && hundredths !== 0n ? '-' : ''
  return {
    changeAmount: delta.toString(),
    changeRate:
      sign +
      hundredths / 100n +
      '.' +
      String(hundredths % 100n).padStart(2, '0'),
    direction:
      delta > 0n
        ? ('UP' as const)
        : delta < 0n
          ? ('DOWN' as const)
          : ('FLAT' as const),
  }
}

export function validateChange(q: QuoteView): Partial<QuoteChange> {
  const {
    previousCloseStatus: status,
    previousClose: close,
    previousCloseDate: date,
  } = q
  const day = tradingDay(q)
  // 초기 v1 응답에는 previousClose만 있다. 기준일 없는 값을 실시간 계산에 쓰지 않는다.
  if (
    status === undefined &&
    date === undefined &&
    q.changeAmount === undefined &&
    q.changeRate === undefined &&
    q.direction === undefined
  )
    return { previousClose: null }
  if (!day) return absent('NOT_APPLICABLE')
  if (
    status === 'MISSING' ||
    status === 'INVALID' ||
    status === 'UNAVAILABLE' ||
    status === 'NOT_APPLICABLE'
  )
    return absent(status)
  if (
    status !== 'AVAILABLE' ||
    typeof close !== 'string' ||
    !/^[1-9]\d{0,11}$/.test(close) ||
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date >= day ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return absent('INVALID')
  const expected = calculateChange(q.price, close)
  if (
    q.direction !== expected.direction ||
    q.changeAmount !== expected.changeAmount ||
    q.changeRate !== expected.changeRate
  )
    return absent('INVALID')
  return {}
}

export function withReference(
  tick: QuoteView,
  reference: QuoteView,
): QuoteView {
  const day = tradingDay(tick)
  if (
    !day ||
    day !== tradingDay(reference) ||
    tick.dataset !== reference.dataset ||
    tick.symbol !== reference.symbol
  )
    return { ...tick, ...absent('NOT_APPLICABLE') }
  const { previousClose, previousCloseDate, previousCloseStatus } = reference
  if (
    previousCloseStatus !== 'AVAILABLE' ||
    !previousClose ||
    !previousCloseDate
  )
    return {
      ...tick,
      ...absent(
        previousCloseStatus === 'AVAILABLE'
          ? 'INVALID'
          : (previousCloseStatus ?? 'MISSING'),
      ),
    }
  return {
    ...tick,
    previousClose,
    previousCloseDate,
    previousCloseStatus,
    ...calculateChange(tick.price, previousClose),
  }
}
