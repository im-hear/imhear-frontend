import { it, expect } from 'vitest'
import { chartScale } from '@/features/stock/utils/chartScale'
import { buildSonification } from '@/features/stock/utils/chartSonification'
import type { Candle } from '@/features/stock/types/stock.types'
it('compresses closed sessions and preserves gaps in the plot and sound', () => {
  const bars: Candle[] = [
    '2026-12-18T10:55Z',
    '2026-12-21T00:00Z',
    '2026-12-21T00:05Z',
    '2026-12-21T01:30Z',
  ].map((time, i) => ({
    time,
    gapBefore: i === 1 ? 'closed' : 'none',
    high: 105,
    low: 99,
    open: 100,
    close: 101 + i,
    volume: 20,
  }))
  const scale = chartScale(bars, 5)
  expect([...scale.breaks]).toEqual([1, 3])
  expect(scale.positions.at(-1)).toBe(508)
  expect(scale.positions[1]).toBeLessThan(150)
  const plan = buildSonification(bars, {
    intervalMinutes: 5,
    sample: false,
    now: Date.parse('2026-12-21T01:33Z'),
  })
  expect(plan.notes.map((n) => n.gapBefore)).toEqual([false, true, false, true])
  expect(plan.summary).toContain('집계 중')
})
