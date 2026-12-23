import {
  intervals,
  validDay,
  validWindow,
  type ChartRange,
  type Interval,
  type PeriodBar,
  type PeriodChart,
} from '../utils/periodChart'
import { validateChange, type QuoteChange } from '../utils/quoteChange'
import { onDemand, validListing } from '../utils/stockCatalog'
const endpoint = (symbol: string) =>
  onDemand(symbol) ? '/api/capture' : '/api/v1'
import { requestResponse } from '@/lib/http'

export type MarketQuote = QuoteChange & {
  schemaVersion: 1
  dataset: string
  symbol: string
  price: string
  currency: 'KRW'
  asOf: string | null
  chartAsOf?: string | null
  receivedAt: string
  sourceEventId?: string | null
  orderKey?: string | null
  eventId: string
  source: 'kis-ticks' | 'kis-rest-price' | 'kiwoom-ticks' | 'kiwoom-rest-price'
  status: 'fresh' | 'stale' | 'future' | 'sample' | 'unverified'
  coverage: 'unknown'
  sample: boolean
  maxAgeSeconds: number
  policyVersion: string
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
  gapBefore?: 'none' | 'closed' | 'unknown'
  source:
    | 'kis-ticks'
    | 'kis-rest-minute'
    | 'kiwoom-ticks'
    | 'kiwoom-rest-minute'
    | 'kiwoom-mixed'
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
  source:
    | 'kis-ticks'
    | 'kis-rest-minute'
    | 'kiwoom-ticks'
    | 'kiwoom-rest-minute'
    | 'kiwoom-mixed'
  coverage: 'unknown'
  sample: boolean
  bars: MarketBar[]
}
export type StreamQuote = Omit<
  MarketQuote,
  'eventId' | 'policyVersion' | keyof QuoteChange | 'chartAsOf'
> &
  Partial<QuoteChange> & {
    source: 'kiwoom-ticks'
    asOf: string
    sourceEventId: string
    orderKey: string
  }
export type QuoteView = MarketQuote | StreamQuote
export const isRestQuote = (quote: QuoteView) =>
  quote.source.endsWith('-rest-price')
export const providerName = (source: string) =>
  source.startsWith('kiwoom-') ? '키움' : 'KIS'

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
    ![
      'kis-ticks',
      'kis-rest-price',
      'kis-rest-minute',
      'kiwoom-ticks',
      'kiwoom-rest-price',
      'kiwoom-rest-minute',
      'kiwoom-mixed',
    ].includes(String(n.source)) ||
    n.coverage !== 'unknown' ||
    typeof n.dataset !== 'string' ||
    !/^(live-(kiwoom-)?(paper|real)|replay-[a-z0-9_-]{1,48})$/.test(
      n.dataset,
    ) ||
    typeof n.sample !== 'boolean' ||
    n.sample !== n.dataset.startsWith('replay-') ||
    String(n.source).startsWith('kiwoom-') !==
      /^(live|replay)-kiwoom-/.test(n.dataset)
  )
    throw invalid()
  return n
}
async function read(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await requestResponse(url, { signal })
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
  return readQuote(symbol, '', signal)
}
export function getQuoteSnapshot(symbol: string, signal?: AbortSignal) {
  return readQuote(symbol, '/snapshot', signal)
}
async function readQuote(
  symbol: string,
  path: '' | '/snapshot',
  signal?: AbortSignal,
): Promise<MarketQuote> {
  if (!validListing(symbol)) throw new MarketApiError('INVALID_SYMBOL')
  const n = common(
    await read(`${endpoint(symbol)}/quotes/${symbol}${path}`, signal),
    symbol,
  )
  const validSourceTime = ['kis-rest-price', 'kiwoom-rest-price'].includes(
    String(n.source),
  )
    ? n.asOf === null &&
      n.status === 'unverified' &&
      !n.sample &&
      (n.chartAsOf === null || time(n.chartAsOf))
    : ['kis-ticks', 'kiwoom-ticks'].includes(String(n.source)) &&
      time(n.asOf) &&
      ['fresh', 'stale', 'future', 'sample'].includes(String(n.status))
  if (
    !validOrdering(n) ||
    !price(n.price) ||
    !validSourceTime ||
    !time(n.receivedAt) ||
    n.currency !== 'KRW' ||
    typeof n.eventId !== 'string' ||
    !/^[a-f0-9]{64}$/.test(n.eventId) ||
    n.sample !== (n.status === 'sample') ||
    !Number.isInteger(n.maxAgeSeconds) ||
    Number(n.maxAgeSeconds) <= 0 ||
    typeof n.policyVersion !== 'string'
  )
    throw invalid()
  const quote = n as MarketQuote
  return { ...quote, ...validateChange(quote) }
}
export async function getBars(
  symbol: string,
  start: string,
  end: string,
  interval: number,
  signal?: AbortSignal,
): Promise<MarketBars> {
  if (!validListing(symbol) || !time(start) || !time(end))
    throw new MarketApiError('INVALID_MARKET_QUERY')
  const params = new URLSearchParams({
    start,
    end,
    intervalMinutes: String(interval),
  })
  const n = common(
    await read(`${endpoint(symbol)}/bars/${symbol}?${params}`, signal),
    symbol,
  )
  if (
    !time(n.start) ||
    !time(n.end) ||
    Date.parse(n.start) !== Date.parse(start) ||
    Date.parse(n.end) !== Date.parse(end) ||
    n.intervalMinutes !== interval ||
    ![
      'kis-ticks',
      'kis-rest-minute',
      'kiwoom-ticks',
      'kiwoom-rest-minute',
      'kiwoom-mixed',
    ].includes(String(n.source)) ||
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
      Number(b.volume) < (String(b.source).endsWith('-rest-minute') ? 0 : 1) ||
      !Number.isInteger(b.observedMinutes) ||
      Number(b.observedMinutes) < 1 ||
      Number(b.observedMinutes) > interval ||
      typeof b.revision !== 'string' ||
      // Spring aggregates every interval into a digest. Legacy Kiwoom snapshots used a numeric revision.
      (!/^[a-f0-9]{64}$/.test(b.revision) &&
        !(
          n.source === 'kiwoom-rest-minute' &&
          /^(0|[1-9]\d{0,18})$/.test(b.revision) &&
          BigInt(b.revision) <= 9223372036854775807n
        )) ||
      (n.source === 'kiwoom-mixed'
        ? !['kiwoom-ticks', 'kiwoom-rest-minute', 'kiwoom-mixed'].includes(
            String(b.source),
          )
        : b.source !== n.source) ||
      (b.source === 'kiwoom-mixed' && Number(b.observedMinutes) < 2) ||
      (b.gapBefore !== undefined &&
        !['none', 'closed', 'unknown'].includes(String(b.gapBefore))) ||
      b.status !== 'provisional' ||
      b.coverage !== 'unknown'
    )
      throw invalid()
    previous = instant
  }
  return n as MarketBars
}

function validOrdering(n: Record<string, unknown>): boolean {
  if (n.source === 'kiwoom-rest-price')
    return n.sourceEventId === null && n.orderKey === null
  if (n.source === 'kiwoom-ticks')
    return (
      typeof n.sourceEventId === 'string' &&
      /^[a-f0-9]{64}$/.test(n.sourceEventId) &&
      typeof n.orderKey === 'string' &&
      /^\d{36}$/.test(n.orderKey)
    )
  return (
    (n.orderKey == null ||
      (typeof n.orderKey === 'string' && /^\d{36}$/.test(n.orderKey))) &&
    (n.sourceEventId == null ||
      (typeof n.sourceEventId === 'string' &&
        /^[a-f0-9]{64}$/.test(n.sourceEventId)))
  )
}

export function parseStreamQuote(
  value: unknown,
  symbol: string,
  dataset: string,
): StreamQuote {
  const n = common(value, symbol)
  if (
    n.dataset !== dataset ||
    n.source !== 'kiwoom-ticks' ||
    !validOrdering(n) ||
    !price(n.price) ||
    n.currency !== 'KRW' ||
    !time(n.asOf) ||
    !time(n.receivedAt) ||
    !['fresh', 'stale', 'future', 'sample'].includes(String(n.status)) ||
    n.sample !== (n.status === 'sample') ||
    !Number.isInteger(n.maxAgeSeconds) ||
    Number(n.maxAgeSeconds) <= 0
  )
    throw invalid()
  return n as StreamQuote
}

export async function getPeriodChart(
  symbol: string,
  dataset: string,
  interval: Interval,
  range: ChartRange,
  signal?: AbortSignal,
): Promise<PeriodChart> {
  const { start, end } = range
  if (
    !validListing(symbol) ||
    !Object.hasOwn(intervals, interval) ||
    !validDay(start) ||
    !validDay(end) ||
    start > end ||
    Date.parse(end) - Date.parse(start) >= 3660 * 86400000
  )
    throw new MarketApiError('CHART_RANGE_INVALID')
  if (!/^live-kiwoom-(paper|real)$/.test(dataset))
    throw new MarketApiError('CHART_SOURCE_DISABLED')
  const response = await requestResponse(
    endpoint(symbol) +
      '/charts/' +
      symbol +
      '?' +
      new URLSearchParams({ interval, start, end }),
    { signal },
  )
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 400) throw new MarketApiError('CHART_RANGE_INVALID')
    if (
      response.status === 503 &&
      body &&
      typeof body === 'object' &&
      'code' in body &&
      body.code === 'CHART_SOURCE_DISABLED'
    )
      throw new MarketApiError('CHART_SOURCE_DISABLED')
    throw new MarketApiError('MARKET_UNAVAILABLE')
  }
  const n = object(body)
  if (
    n.schemaVersion !== 1 ||
    n.symbol !== symbol ||
    n.dataset !== dataset ||
    n.start !== start ||
    n.end !== end ||
    n.interval !== interval ||
    n.source !== 'kiwoom-rest-daily' ||
    n.coverage !== 'unknown' ||
    n.adjusted !== false ||
    n.currency !== 'KRW' ||
    !Array.isArray(n.bars) ||
    n.bars.length > 3660
  )
    throw invalid()
  let previous = ''
  for (const raw of n.bars) {
    const b = object(raw) as PeriodBar
    if (
      !validWindow(b, range, interval) ||
      b.startDate <= previous ||
      b.status !== 'provisional' ||
      typeof b.inProgress !== 'boolean' ||
      !time(b.fetchedAt) ||
      ![b.open, b.high, b.low, b.close].every(price) ||
      Number(b.low) > Math.min(Number(b.open), Number(b.close)) ||
      Number(b.high) < Math.max(Number(b.open), Number(b.close)) ||
      !Number.isSafeInteger(b.volume) ||
      b.volume < 0
    )
      throw invalid()
    previous = b.endDate
  }
  return n as PeriodChart
}
