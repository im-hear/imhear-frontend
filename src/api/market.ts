export type MarketQuote = {
  schemaVersion: 1
  dataset: string
  symbol: string
  price: string
  currency: 'KRW'
  asOf: string | null
  chartAsOf?: string | null
  receivedAt: string
  eventId: string
  source: 'kis-ticks' | 'kis-rest-price'
  status: 'fresh' | 'stale' | 'future' | 'sample' | 'unverified'
  coverage: 'unknown'
  sample: boolean
  maxAgeSeconds: number
  policyVersion: string
  previousClose: string | null
}
export type MarketBar = {
  start: string
  intervalSeconds: number
  open: string
  high: string
  low: string
  close: string
  volume: number
  revision: string
  observedMinutes: number
  source: 'kis-ticks' | 'kis-rest-minute'
  status: 'provisional'
  coverage: 'unknown'
}
export type MarketBars = {
  schemaVersion: 1
  dataset: string
  symbol: string
  start: string
  end: string
  intervalMinutes: number
  source: 'kis-ticks' | 'kis-rest-minute'
  coverage: 'unknown'
  sample: boolean
  bars: MarketBar[]
}
export class MarketApiError extends Error {
  constructor(public code: string) {
    super(code)
  }
}
const invalid = () => new MarketApiError('INVALID_MARKET_RESPONSE')
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw invalid()
  return value as Record<string, unknown>
}
function price(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{0,11}$/.test(value)
}
function time(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /(Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
  )
}
function common(value: unknown, symbol: string) {
  const n = object(value)
  if (
    n.schemaVersion !== 1 ||
    n.symbol !== symbol ||
    !['kis-ticks', 'kis-rest-price', 'kis-rest-minute'].includes(
      String(n.source),
    ) ||
    n.coverage !== 'unknown' ||
    typeof n.dataset !== 'string' ||
    !/^(live-(paper|real)|replay-[a-z0-9_-]{1,48})$/.test(n.dataset) ||
    typeof n.sample !== 'boolean' ||
    n.sample !== n.dataset.startsWith('replay-')
  )
    throw invalid()
  return n
}
async function read(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok)
    throw new MarketApiError(
      response.status === 404 ? 'QUOTE_NOT_FOUND' : 'MARKET_UNAVAILABLE',
    )
  try {
    return await response.json()
  } catch {
    throw invalid()
  }
}
export async function getQuote(
  symbol: string,
  signal?: AbortSignal,
): Promise<MarketQuote> {
  if (!/^\d{6}$/.test(symbol)) throw new MarketApiError('INVALID_SYMBOL')
  const n = common(await read(`/api/v1/quotes/${symbol}`, signal), symbol)
  const validSourceTime =
    n.source === 'kis-rest-price'
      ? n.asOf === null &&
        n.status === 'unverified' &&
        !n.sample &&
        (n.chartAsOf === null || time(n.chartAsOf))
      : n.source === 'kis-ticks' &&
        time(n.asOf) &&
        ['fresh', 'stale', 'future', 'sample'].includes(String(n.status))
  if (
    !price(n.price) ||
    !validSourceTime ||
    !time(n.receivedAt) ||
    n.currency !== 'KRW' ||
    typeof n.eventId !== 'string' ||
    !/^[a-f0-9]{64}$/.test(n.eventId) ||
    n.sample !== (n.status === 'sample') ||
    !Number.isInteger(n.maxAgeSeconds) ||
    Number(n.maxAgeSeconds) <= 0 ||
    typeof n.policyVersion !== 'string' ||
    (n.previousClose !== null && !price(n.previousClose))
  )
    throw invalid()
  return n as MarketQuote
}
export async function getBars(
  symbol: string,
  start: string,
  end: string,
  interval: number,
  signal?: AbortSignal,
): Promise<MarketBars> {
  if (!/^\d{6}$/.test(symbol) || !time(start) || !time(end))
    throw new MarketApiError('INVALID_MARKET_QUERY')
  const params = new URLSearchParams({
    start,
    end,
    intervalMinutes: String(interval),
  })
  const n = common(
    await read(`/api/v1/bars/${symbol}?${params}`, signal),
    symbol,
  )
  if (
    !time(n.start) ||
    !time(n.end) ||
    Date.parse(n.start) !== Date.parse(start) ||
    Date.parse(n.end) !== Date.parse(end) ||
    n.intervalMinutes !== interval ||
    !['kis-ticks', 'kis-rest-minute'].includes(String(n.source)) ||
    !Array.isArray(n.bars) ||
    n.bars.length > 10080
  )
    throw invalid()
  let previous = -Infinity
  for (const value of n.bars) {
    const b = object(value)
    if (!time(b.start)) throw invalid()
    const instant = Date.parse(b.start)
    if (
      instant <= previous ||
      instant < Date.parse(start) ||
      instant >= Date.parse(end) ||
      instant % (interval * 60000) !== 0 ||
      b.intervalSeconds !== interval * 60 ||
      !price(b.open) ||
      !price(b.high) ||
      !price(b.low) ||
      !price(b.close) ||
      Number(b.low) > Math.min(Number(b.open), Number(b.close)) ||
      Number(b.high) < Math.max(Number(b.open), Number(b.close)) ||
      !Number.isSafeInteger(b.volume) ||
      Number(b.volume) < (n.source === 'kis-rest-minute' ? 0 : 1) ||
      !Number.isInteger(b.observedMinutes) ||
      Number(b.observedMinutes) < 1 ||
      Number(b.observedMinutes) > interval ||
      typeof b.revision !== 'string' ||
      !/^[a-f0-9]{64}$/.test(b.revision) ||
      b.source !== n.source ||
      b.status !== 'provisional' ||
      b.coverage !== 'unknown'
    )
      throw invalid()
    previous = instant
  }
  return n as MarketBars
}
