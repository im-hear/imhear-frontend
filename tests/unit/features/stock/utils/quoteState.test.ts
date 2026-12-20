import { expect, it } from 'vitest'
import { newerQuote } from '@/features/stock/utils/quoteState'
import { type MarketQuote } from '@/features/stock/api/market.api'
import { restQuote } from '../../../../fixtures/stock/fixtures'
it('accepts a newer legacy KIS tick lacking cumulative-volume ordering', () => {
  const current: MarketQuote = {
    ...restQuote,
    dataset: 'live-paper',
    source: 'kis-ticks',
  }
  const next: MarketQuote = {
    ...current,
    price: '71000',
    asOf: '2026-12-10T00:00:02Z',
    receivedAt: '2026-12-10T00:00:03Z',
    orderKey: null,
  }
  expect(newerQuote(current, next)).toBe(next)
  expect(newerQuote(next, current)).toBe(next)
})
it('keeps ordered Kiwoom ticks when an unordered REST response arrives', () => {
  const current = restQuote as MarketQuote
  const next: MarketQuote = {
    ...current,
    source: 'kiwoom-rest-price',
    price: '1',
    asOf: null,
    sourceEventId: null,
    orderKey: null,
    status: 'unverified',
  }
  expect(newerQuote(current, next)).toBe(current)
})
