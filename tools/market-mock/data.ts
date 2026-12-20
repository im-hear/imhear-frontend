import type {
  MarketBars,
  MarketQuote,
} from '../../src/features/stock/api/market.api'

export type Scenario = 'normal' | 'single' | 'empty' | 'gaps'
export const dataset = 'replay-kiwoom-demo'
const minute = 60000
const bases: Record<string, number> = {
  '005930': 180000,
  '000660': 240000,
  '035420': 200000,
  '005380': 220000,
  '035720': 55000,
  '373220': 380000,
}
export const supportsSymbol = (symbol: string) => Object.hasOwn(bases, symbol)
const stamp = (now: number) => Math.floor(now / 3000) * 3000
// Synthetic continuous time, not a reconstruction of exchange sessions.
function priceAt(symbol: string, time: number) {
  const base = bases[symbol]
  if (!base) throw new Error('Unsupported demo symbol')
  const phase = time / minute + (Number(symbol) % 97)
  return (
    Math.round(
      (base +
        base *
          (0.025 * Math.sin(phase / 90) +
            0.009 * Math.sin(phase / 13) +
            0.003 * Math.sin(phase / 3))) /
        100,
    ) * 100
  )
}
function id(value: number) {
  return Math.trunc(value).toString(16).padStart(64, '0')
}
export function demoQuote(
  symbol: string,
  now: number,
): MarketQuote & { asOf: string; orderKey: string; sourceEventId: string } {
  const time = stamp(now),
    asOf = new Date(time).toISOString()
  return {
    schemaVersion: 1,
    dataset,
    symbol,
    price: String(priceAt(symbol, time)),
    currency: 'KRW',
    asOf,
    receivedAt: asOf,
    sourceEventId: id(time + Number(symbol)),
    eventId: id(time + Number(symbol)),
    orderKey: asOf.replace(/\D/g, '').padEnd(36, '0'),
    source: 'kiwoom-ticks',
    status: 'sample',
    coverage: 'unknown',
    sample: true,
    maxAgeSeconds: 30,
    policyVersion: 'demo-v1',
    previousClose: null,
  }
}
export function demoBars(
  symbol: string,
  start: string,
  end: string,
  interval: number,
  now: number,
  scenario: Scenario = 'normal',
): MarketBars {
  const from = Date.parse(start),
    to = Date.parse(end),
    latest = stamp(now)
  if (
    ![1, 60].includes(interval) ||
    !Number.isFinite(from) ||
    !Number.isFinite(to) ||
    from >= to ||
    to - from > 7 * 86400000
  )
    throw new Error('Invalid demo range')
  const groups = new Map<number, MarketBars['bars'][number]>()
  for (
    let time = Math.ceil(from / minute) * minute;
    time < to && time <= latest;
    time += minute
  ) {
    if (
      scenario === 'empty' ||
      (scenario === 'gaps' && Math.floor(time / minute) % 60 < 10)
    )
      continue
    const bucket = Math.floor(time / (interval * minute)) * interval * minute
    if (bucket < from) continue
    const open = priceAt(symbol, time),
      close = priceAt(symbol, Math.min(time + 57000, latest))
    const high = Math.max(open, close) + 100,
      low = Math.min(open, close) - 100
    const volume = 100 + (Math.floor(time / minute) % 900)
    const existing = groups.get(bucket)
    if (existing) {
      existing.high = String(Math.max(Number(existing.high), high))
      existing.low = String(Math.min(Number(existing.low), low))
      existing.close = String(close)
      existing.volume += volume
      existing.observedMinutes++
      existing.revision = id(Math.min(time + 57000, latest))
    } else
      groups.set(bucket, {
        start: new Date(bucket).toISOString(),
        intervalSeconds: interval * 60,
        open: String(open),
        high: String(high),
        low: String(low),
        close: String(close),
        volume,
        revision: id(Math.min(time + 57000, latest)),
        observedMinutes: 1,
        source: 'kiwoom-ticks',
        status: 'provisional',
        coverage: 'unknown',
      })
  }
  const bars = [...groups.values()]
  return {
    schemaVersion: 1,
    dataset,
    symbol,
    start,
    end,
    intervalMinutes: interval,
    source: 'kiwoom-ticks',
    coverage: 'unknown',
    sample: true,
    bars: scenario === 'single' ? bars.slice(-1) : bars,
  }
}
