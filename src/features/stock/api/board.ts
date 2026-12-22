import { request, record, AppError } from '@/lib/http'
import { stocks } from '../utils/stockCatalog'

function invalid(): never {
  throw new AppError('INVALID_RESPONSE')
}
function decimal(n: unknown, pattern: RegExp) {
  if (typeof n !== 'string' || !pattern.test(n)) invalid()
  return n
}
function rows(value: unknown, keys: string[], id: string) {
  if (!Array.isArray(value) || value.length !== keys.length) invalid()
  const expected = new Set(keys)
  return value.map((item) => {
    const row = record(item) ?? invalid()
    const key = row[id]
    const asOf = row.asOf
    if (
      typeof key !== 'string' ||
      !expected.delete(key) ||
      typeof asOf !== 'string' ||
      !asOf.endsWith('Z') ||
      !Number.isFinite(Date.parse(asOf))
    )
      invalid()
    const rate = Number(decimal(row.changeRate, /^-?\d{1,4}(?:\.\d{1,6})?$/))
    return { row, key, asOf, rate }
  })
}
export async function getIndices(signal: AbortSignal) {
  const response = record(await request('/api/v1/market/indices', { signal }))
  return rows(response?.indices, ['KOSPI', 'KOSDAQ'], 'code').map(
    ({ row, key, asOf, rate }) => {
      const value = Number(decimal(row.value, /^\d{1,8}(?:\.\d{1,6})?$/))
      if (value <= 0) invalid()
      return { name: key === 'KOSPI' ? '코스피' : '코스닥', value, asOf, rate }
    },
  )
}
const amount = /^(0|[1-9]\d{0,19})$/
function rankingStatus(
  value: unknown,
): 'fresh' | 'stale' | 'future' | 'unknown' {
  if (value === 'fresh' || value === 'stale' || value === 'future') return value
  // Older deployments omit status. Never assume an unverified quote is fresh.
  return 'unknown'
}
export async function getRanking(signal: AbortSignal) {
  const response = record(await request('/api/v1/market/ranking', { signal }))
  return rows(
    response?.rows,
    stocks.map((s) => s.symbol),
    'symbol',
  ).map(({ row, key, asOf, rate }) => ({
    symbol: key,
    status: rankingStatus(row.status),
    asOf,
    rate,
    price: decimal(row.price, /^[1-9]\d{0,11}$/),
    volume: BigInt(decimal(row.volume, amount)),
    turnover: BigInt(decimal(row.turnover, amount)),
    marketCap: BigInt(decimal(row.marketCap, amount)),
  }))
}
export type RankingRow = Awaited<ReturnType<typeof getRanking>>[number]
export function spokenRate(rate: number) {
  if (!rate) return '보합'
  return (
    Math.abs(rate).toLocaleString('ko-KR', { maximumFractionDigits: 6 }) +
    '퍼센트 ' +
    (rate > 0 ? '상승' : '하락')
  )
}
export const stamp = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}).format
export const percent = new Intl.NumberFormat('ko-KR', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format
