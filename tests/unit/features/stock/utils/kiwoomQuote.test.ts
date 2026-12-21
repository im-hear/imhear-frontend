import { expect, it } from 'vitest'
import { livePriceChange } from '@/features/stock/utils/chartTrend'
import { marketQuoteNarration } from '@/features/stock/utils/quote'
import {
  parseStreamQuote,
  type MarketQuote,
} from '@/features/stock/api/market.api'
import { tick, restQuote } from '../../../../fixtures/stock/fixtures'
it('sounds only a new price, including distinct trades in the same timestamp', () => {
  const previous = parseStreamQuote(tick, tick.symbol, tick.dataset)
  const next = parseStreamQuote(
    {
      ...tick,
      price: '71000',
      orderKey: '202612100000000000000000000000000101',
    },
    tick.symbol,
    tick.dataset,
  )
  const now = Date.parse('2026-12-10T00:00:01Z')
  expect(livePriceChange(previous, next, now)).toBe(1000)
  expect(
    livePriceChange(previous, { ...next, price: previous.price }, now),
  ).toBe(0)
  expect(livePriceChange(next, previous, now)).toBe(0)
  expect(livePriceChange(previous, next, now + 60000)).toBe(0)
})
it('narrates a Kiwoom REST quote without inventing a trade timestamp', () => {
  const quote = {
    ...restQuote,
    source: 'kiwoom-rest-price',
    status: 'unverified',
    asOf: null,
    orderKey: null,
    sourceEventId: null,
  } as MarketQuote
  const text = marketQuoteNarration(quote, '삼성전자')
  expect(text).toContain('키움 현재가 조회')
  expect(text).toContain('체결 기준 시각 미제공')
  expect(text).not.toContain('KIS')
})
