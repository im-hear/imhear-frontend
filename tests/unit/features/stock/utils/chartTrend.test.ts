import { expect, it } from 'vitest'
import { chartTrend, livePriceChange } from '@/features/stock/utils/chartTrend'
import type { MarketBars, MarketQuote } from '@/features/stock/api/market.api'

it('summarizes only observed prices with dates and incomplete coverage disclosure', () => {
  const data = {
    intervalMinutes: 1,
    sample: false,
    bars: [
      {
        start: '2026-12-04T06:00:00Z',
        open: '100',
        close: '101',
        low: '99',
        high: '103',
      },
      {
        start: '2026-12-04T06:02:00Z',
        open: '101',
        close: '105',
        low: '100',
        high: '108',
      },
    ],
  } as MarketBars
  const text = chartTrend(data, '삼성전자', '1주')
  expect(text).toContain('상승 5원 (+5.00%)')
  expect(text).toContain('최고 108원, 최저 99원')
  expect(text).toContain('12월 4일')
  expect(text).toContain('시가 100원')
  expect(text).toContain('종가 105원')
  expect(text).toContain('1주 전체의 경향은 아니에요')
  expect(text).toContain('봉 사이 시간 간격이 있어요')
})
it('never invents a trend from a single candle or absent data', () => {
  expect(chartTrend(null, '삼성전자', '3개월')).toContain(
    '경향을 계산할 수 없어요',
  )
  expect(
    chartTrend(
      { bars: [{ start: '2026-12-04T06:00:00Z' }] } as MarketBars,
      '삼성전자',
      '1일',
    ),
  ).toContain('2개 이상')
})
it('ignores first, flat, stale, future, reversed, sample and cross-symbol live prices', () => {
  const now = Date.parse('2026-12-07T01:00:20Z')
  const quote = {
    source: 'kis-ticks',
    symbol: '005930',
    dataset: 'live-paper',
    status: 'fresh',
    sample: false,
    price: '100',
    asOf: '2026-12-07T01:00:10Z',
    maxAgeSeconds: 30,
  } as MarketQuote
  const next = { ...quote, asOf: '2026-12-07T01:00:20Z', price: '105' }
  expect(livePriceChange(quote, next, now)).toBe(5)
  expect(livePriceChange(null, next, now)).toBe(0)
  for (const invalid of [
    { ...next, status: 'stale' },
    { ...next, asOf: '2026-12-07T01:00:21Z' },
    { ...next, asOf: quote.asOf },
    { ...next, price: '100' },
    { ...next, symbol: '000660' },
    { ...next, sample: true },
    { ...next, source: 'kis-rest-price' },
    { ...next, dataset: 'live-real' },
  ] as MarketQuote[])
    expect(livePriceChange(quote, invalid, now)).toBe(0)
  expect(livePriceChange(quote, next, now + 60000)).toBe(0)
})
