import { it, expect, vi, afterEach } from 'vitest'
import { getPeriodChart } from '@/features/stock/api/market.api'
import { threeMonths } from '@/features/stock/utils/periodChart'

const range = { start: '2024-12-30', end: '2025-01-05' }
const bar = {
  startDate: range.start,
  endDate: range.end,
  open: '100',
  close: '90',
  high: '110',
  low: '80',
  volume: 20,
  observedDays: 2,
  inProgress: false,
  partial: false,
  status: 'provisional',
  fetchedAt: '2025-01-06T00:00:00Z',
}
const data = {
  schemaVersion: 1,
  dataset: 'live-kiwoom-paper',
  symbol: '005930',
  ...range,
  interval: 'WEEK',
  source: 'kiwoom-rest-daily',
  adjusted: false,
  currency: 'KRW',
  coverage: 'unknown',
  bars: [bar],
}
function serve(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(body, { status })),
  )
}
afterEach(() => {
  vi.unstubAllGlobals()
})
const read = () => getPeriodChart('005930', data.dataset, 'WEEK', range)
it('preserves symbol and inclusive week across calendar years', async () => {
  serve(data)
  expect(await read()).toEqual(data)
  expect(vi.mocked(fetch).mock.calls[0]?.[0]).toMatchObject({
    url: expect.stringContaining(
      '/charts/005930?interval=WEEK&start=2024-12-30&end=2025-01-05',
    ),
  })
})
it('uses KST and clamps a month end in a leap year', () => {
  expect(threeMonths(Date.parse('2024-05-30T15:00:00Z'))).toEqual({
    start: '2024-02-29',
    end: '2024-05-31',
  })
  expect(threeMonths(Date.parse('2025-01-01T00:00:00Z')).start).toBe(
    '2024-10-01',
  )
})
it('accepts a clipped month and rejects reversed months', async () => {
  const a = { ...bar, partial: true, endDate: '2024-12-31' },
    b = { ...bar, partial: true, startDate: '2025-01-01' }
  const month = () => getPeriodChart('005930', data.dataset, 'MONTH', range)
  serve({ ...data, interval: 'MONTH', bars: [a, b] })
  expect((await month()).bars).toHaveLength(2)
  serve({ ...data, interval: 'MONTH', bars: [b, a] })
  await expect(month()).rejects.toThrow('INVALID_MARKET_RESPONSE')
})
it.each([
  { symbol: '000660' },
  { dataset: 'live-kiwoom-real' },
  { adjusted: true },
  { interval: 'MONTH' },
  { bars: [bar, bar] },
  ...[
    { volume: -1 },
    { volume: 1.2 },
    { low: '95' },
    { high: '99' },
    { open: 100 },
    { observedDays: 8 },
    { partial: true },
    { endDate: '2025-02-30' },
    { inProgress: null },
  ].map((p) => ({ bars: [{ ...bar, ...p }] })),
])('rejects inconsistent financial data %o', async (patch) => {
  serve({ ...data, ...patch })
  await expect(read()).rejects.toThrow('INVALID_MARKET_RESPONSE')
})
it.each([
  [400, 'CHART_RANGE_INVALID'],
  [503, 'CHART_SOURCE_DISABLED'],
  [503, 'MARKET_UNAVAILABLE'],
] as const)('maps HTTP %s to %s', async (status, code) => {
  serve({ code }, status)
  await expect(read()).rejects.toThrow(code)
})
