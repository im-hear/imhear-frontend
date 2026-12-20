import { expect, it } from 'vitest'
import { buildSonification } from '@/features/stock/utils/chartSonification'
const now = Date.parse('2026-12-11T02:00:00Z')
const bars = (prices: number[], gaps = false) =>
  prices.map((close, i) => ({
    time: new Date(now - 3600000 + i * (gaps ? 120000 : 60000)).toISOString(),
    close,
    open: close,
    high: close,
    low: close,
    volume: 1,
    status: 'provisional' as const,
  }))
const plan = (prices: number[]) =>
  buildSonification(bars(prices), { intervalMinutes: 1, sample: false, now })
it('maps rising prices to bounded increasing pitch and copies the snapshot', () => {
  const input = bars([100, 200, 300])
  const result = buildSonification(input, {
    intervalMinutes: 1,
    sample: true,
    now,
  })
  expect(result.reason).toBe('')
  expect(result.notes.map((n) => n.frequency)).toEqual([220, 440, 880])
  input[0]!.close = 999
  expect(result.candles[0]!.close).toBe(100)
  expect(result.summary).toContain('예시')
  expect(result.summary).toContain('2026년 12월 11일')
})
it('keeps first/last and global extrema with bounded work for long ranges', () => {
  const prices = Array.from({ length: 1440 }, (_, i) => 100 + (i % 17))
  prices[314] = 1
  prices[777] = 999
  const result = plan(prices)
  expect(result.notes.length).toBeLessThanOrEqual(60)
  expect(result.notes[0]!.index).toBe(0)
  expect(result.notes.at(-1)!.index).toBe(1439)
  expect(result.notes.map((n) => n.index)).toContain(314)
  expect(result.notes.map((n) => n.index)).toContain(777)
  expect(result.duration).toBeLessThanOrEqual(12)
})
it('constant prices retain a middle pitch; no/one point and unsupported interval are explicit', () => {
  expect(plan([100, 100]).notes.every((n) => n.frequency === 440)).toBe(true)
  expect(plan([100, 100]).summary).toContain('변화 없음')
  expect(plan([]).reason).toContain('없어요')
  expect(plan([100]).reason).toContain('1개')
  expect(
    buildSonification(bars([100, 200]), {
      intervalMinutes: 60,
      sample: false,
      now,
    }).reason,
  ).toContain('1분봉')
})
it('does not hide gaps or re-sort conflicting/invalid data', () => {
  const result = buildSonification(bars([100, 200, 150], true), {
    intervalMinutes: 1,
    sample: false,
    now,
  })
  expect(result.notes[1]!.gapBefore).toBe(true)
  expect(result.summary).toContain('시간 간격')
  const reversed = bars([100, 200]).reverse()
  expect(
    buildSonification(reversed, { intervalMinutes: 1, sample: false, now })
      .reason,
  ).not.toBe('')
  expect(plan([NaN, 100]).reason).not.toBe('')
})
it('labels collection time and provisional data without claiming a live or complete session', () => {
  const result = plan([100, 200])
  expect(result.summary).toContain('잠정')
  expect(result.summary).toContain('최신성')
  expect(result.summary).toContain('상대')
})
