import { describe, expect, it } from 'vitest'
import { stocks } from './market'
import { quoteNarration, marketQuoteNarration } from './quote'
import type { MarketQuote } from '../api/market'

it('still discloses retained replay prices after a refresh failure', () => {
  const quote = {
    sample: true,
    status: 'sample',
    price: '120',
    asOf: '2026-12-03T00:02:00Z',
  } as MarketQuote
  const text = marketQuoteNarration(quote, '삼성전자', '조회 실패')
  expect(text).toContain('실제 시세가 아니에요')
  expect(text).toContain('실패')
})
describe('quote narration follows the visible state', () => {
  it.each(['loading', 'unavailable'] as const)(
    'does not read a price while %s',
    (state) => {
      const text = quoteNarration(stocks[0]!, state)
      expect(text).not.toContain('72,300')
    },
  )
  it.each(['stale', 'error'] as const)(
    'announces the previous snapshot as %s',
    (state) => {
      const text = quoteNarration(stocks[0]!, state)
      expect(text).toContain(state === 'stale' ? '지연' : '불러오지 못')
      expect(text).toContain('72,300원')
      expect(text).toContain('10:30 KST')
    },
  )
})
