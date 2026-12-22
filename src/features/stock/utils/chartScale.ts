import type { Candle } from '../types/stock.types'

// Preserve chronological order. Compress overnight breaks and bound unknown
// gaps without connecting the two endpoints of an unobserved range.
export function chartScale(candles: readonly Candle[], interval: number) {
  const offsets: number[] = []
  let span = 0
  const breaks = new Set<number>()
  candles.forEach((item, i) => {
    const prev = candles[i - 1]
    if (prev) {
      const steps =
        (Date.parse(item.time) - Date.parse(prev.time)) / (interval * 60000)
      if (
        steps > 1 ||
        item.gapBefore === 'unknown' ||
        item.gapBefore === 'closed'
      )
        breaks.add(i)
      span += item.gapBefore === 'closed' ? 1.5 : Math.min(steps, 4)
    }
    offsets.push(span)
  })
  return {
    positions: offsets.map((v) => (span ? 12 + (496 * v) / span : 260)),
    breaks,
    width: Math.min(8, 340 / Math.max(1, span)),
  }
}
