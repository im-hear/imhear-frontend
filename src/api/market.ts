export type MarketQuote = {
  schemaVersion: 1
  dataset: string
  symbol: string
  price: string
  currency: 'KRW'
  asOf: string
  receivedAt: string
  eventId: string
  source: 'kis-ticks'
  status: 'fresh' | 'stale' | 'future' | 'sample'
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
  source: 'kis-ticks'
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
  source: 'kis-ticks'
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
    n.source !== 'kis-ticks' ||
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
  if (
    !price(n.price) ||
    !time(n.asOf) ||
    !time(n.receivedAt) ||
    n.currency !== 'KRW' ||
    typeof n.eventId !== 'string' ||
    !/^[a-f0-9]{64}$/.test(n.eventId) ||
    !['fresh', 'stale', 'future', 'sample'].includes(String(n.status)) ||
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
      Number(b.volume) <= 0 ||
      !Number.isInteger(b.observedMinutes) ||
      Number(b.observedMinutes) < 1 ||
      Number(b.observedMinutes) > interval ||
      typeof b.revision !== 'string' ||
      !/^[a-f0-9]{64}$/.test(b.revision) ||
      b.source !== 'kis-ticks' ||
      b.status !== 'provisional' ||
      b.coverage !== 'unknown'
    )
      throw invalid()
    previous = instant
  }
  return n as MarketBars
}
