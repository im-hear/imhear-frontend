import { getBars, type MarketBar, type MarketBars } from '../api/market.api'

const minute = 60_000
export type GapCache = Map<string, { until: number; bars: MarketBar[] }>

// The API selects one source per range. Request only missing minutes so
// REST observations never replace or double-count a trade-derived candle.
export async function fillMinuteGaps(
  chart: MarketBars,
  signal: AbortSignal,
  cache: GapCache = new Map(),
): Promise<MarketBars> {
  if (
    chart.sample ||
    chart.source !== 'kiwoom-ticks' ||
    chart.intervalMinutes !== 1 ||
    !chart.dataset.startsWith('live-kiwoom-') ||
    signal.aborted
  )
    return chart
  const missing: MarketBar[] = []
  const pending: Promise<void>[] = []
  for (let i = chart.bars.length - 1; i > 0; i--) {
    const start = Date.parse(chart.bars[i - 1]!.start) + minute
    const end = Date.parse(chart.bars[i]!.start)
    if (end <= start || end - start > 30 * minute) continue
    const key = [chart.dataset, chart.symbol, start, end].join('/')
    const hit = cache.get(key)
    if (hit && hit.until > Date.now()) {
      missing.push(...hit.bars)
      continue
    }
    if (pending.length >= 3) continue
    pending.push(load(start, end, key))
  }
  async function load(start: number, end: number, key: string) {
    try {
      const part = await getBars(
        chart.symbol,
        new Date(start).toISOString(),
        new Date(end).toISOString(),
        1,
        signal,
      )
      if (
        signal.aborted ||
        part.sample ||
        part.dataset !== chart.dataset ||
        part.symbol !== chart.symbol ||
        part.intervalMinutes !== 1 ||
        part.source !== 'kiwoom-rest-minute'
      )
        return
      const bars = part.bars.filter((b) => {
        const t = Date.parse(b.start)
        return (
          b.source === part.source &&
          b.intervalSeconds === 60 &&
          t >= start &&
          t < end &&
          t % minute === 0
        )
      })
      missing.push(...bars)
      if (cache.size >= 32) cache.clear()
      cache.set(key, {
        until:
          Date.now() + (bars.length * minute === end - start ? 180000 : 30000),
        bars,
      })
    } catch {
      // A failed optional lookup must not hide valid ticks.
      if (!signal.aborted)
        cache.set(key, { until: Date.now() + 30000, bars: [] })
    }
  }
  await Promise.all(pending)
  if (!missing.length || signal.aborted) return chart
  return {
    ...chart,
    bars: [...chart.bars, ...missing].sort(
      (a, b) => Date.parse(a.start) - Date.parse(b.start),
    ),
  }
}
