import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getDailyBars, threeMonthRange } from '@/features/stock/api/dailyBars'
import { candleNarration } from '@/features/stock/utils/candleNarration'
import { chartTrend } from '@/features/stock/utils/chartTrend'

const row = {
  startDate: '2026-02-27',
  endDate: '2026-02-27',
  observedDays: 1,
  open: '100',
  high: '120',
  low: '95',
  close: '105',
  volume: 10,
  partial: false,
  inProgress: false,
  status: 'provisional',
  fetchedAt: '2026-02-27T08:00:00Z',
}
const daily = {
  schemaVersion: 1,
  dataset: 'live-kiwoom-paper',
  symbol: '005930',
  interval: 'DAY',
  source: 'kiwoom-rest-daily',
  currency: 'KRW',
  coverage: 'unknown',
  adjusted: false,
  start: '2025-12-31',
  end: '2026-03-31',
  bars: [
    row,
    {
      ...row,
      startDate: '2026-03-03',
      endDate: '2026-03-03',
      fetchedAt: '2026-03-03T08:00:00Z',
    },
  ],
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-03-30T15:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const load = async (response: unknown) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(response))),
  )
  return getDailyBars('005930', daily.dataset, new AbortController().signal)
}
it('uses Seoul calendar boundaries and clamps to the shorter month', () => {
  expect(threeMonthRange(Date.parse('2024-05-30T15:00:00Z'))).toEqual({
    start: '2024-02-29',
    end: '2024-05-31',
  })
})
it('retains only observed days and never narrates midnight as a trade time', async () => {
  const result = await load(daily)
  expect(vi.mocked(fetch).mock.calls[0]![0]).toMatchObject({
    url: expect.stringContaining(
      '/api/v1/charts/005930?interval=DAY&start=2025-12-31&end=2026-03-31',
    ),
  })
  expect(result.bars).toHaveLength(2)
  expect(chartTrend(result, '삼성전자', '3개월')).not.toContain('00:00')
  for (const mode of ['brief', 'detail'] as const) {
    const { text } = candleNarration(
      {
        stock: { symbol: '005930', name: '삼성전자' },
        sample: false,
        notice: '',
        now: Date.now(),
        candle: {
          time: result.bars[0]!.start,
          status: 'provisional',
          open: 100,
          high: 120,
          low: 95,
          close: 105,
          volume: 10,
        },
        intervalMinutes: result.intervalMinutes,
      },
      mode,
    )
    expect(text).toContain('일봉')
    expect(text).not.toMatch(/1440|오전 12시/)
  }
})
it('keeps an empty result empty', async () => {
  expect((await load({ ...daily, bars: [] })).bars).toEqual([])
})
it.each([
  { adjusted: true },
  { symbol: '000660' },
  { dataset: 'live-kiwoom-real' },
  { bars: [row, row] },
  { bars: [{ ...row, low: '101' }] },
  { bars: [{ ...row, volume: -1 }] },
])('rejects mismatched or malformed daily history %j', async (invalid) => {
  await expect(load({ ...daily, ...invalid })).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  })
})
