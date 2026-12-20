import { describe, expect, it } from 'vitest'
import { stocks } from '@/features/stock/utils/stockCatalog'
import {
  quoteNarration,
  marketQuoteNarration,
  compactMarketQuoteNarration,
} from '@/features/stock/utils/quote'
import { restQuote } from '../../../../fixtures/stock/fixtures'
import type { MarketQuote } from '@/features/stock/api/market.api'

it('announces missing REST trade time rather than reading an epoch date', () => {
  const text = marketQuoteNarration(
    {
      source: 'kis-rest-price',
      asOf: null,
      receivedAt: '2026-12-05T14:00:00Z',
      price: '190900',
      status: 'unverified',
      sample: false,
    } as MarketQuote,
    '삼성전자',
  )
  expect(text).toContain('기준 시각 미제공')
  expect(text).not.toContain('1970')
})

it('still discloses retained replay prices after a refresh failure', () => {
  const quote = {
    ...restQuote,
    dataset: 'replay-kiwoom-test',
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

it('reads a compact fresh quote without disconnected-feature commentary', () => {
  const text = compactMarketQuoteNarration(
    {
      ...restQuote,
      source: 'kiwoom-ticks',
      sample: false,
      status: 'fresh',
      price: '72200',
      asOf: '2026-12-11T01:20:00Z',
    },
    '삼성전자',
    '',
    Date.parse('2026-12-11T01:21:00Z'),
  )
  expect(text).toContain('삼성전자, 칠만 이천이백 원')
  expect(text).toContain('오전 10시 20분 기준')
  expect(text).not.toMatch(/전일|연결|KST|2026|최근 수신/)
})
it.each(['stale', 'future'] as const)(
  'preserves %s warnings and old dates in compact readings',
  (status) => {
    const text = compactMarketQuoteNarration(
      {
        ...restQuote,
        source: 'kiwoom-ticks',
        sample: false,
        status,
        price: '72200',
        asOf: '2026-12-10T01:20:00Z',
      },
      '삼성전자',
      '',
      Date.parse('2026-12-11T01:21:00Z'),
    )
    expect(text).toContain(
      status === 'stale' ? '시세 지연' : '시세 시각 확인 필요',
    )
    expect(text).toContain('2026년 12월 10일')
  },
)
it('retains sample and refresh-failure warnings for REST results without fabricating trade time', () => {
  const text = compactMarketQuoteNarration(
    {
      ...restQuote,
      source: 'kiwoom-rest-price',
      sample: true,
      status: 'unverified',
      asOf: null,
    },
    '삼성전자',
    '실패',
  )
  expect(text).toContain('예시 시세')
  expect(text).toContain('갱신 실패')
  expect(text).toContain('체결 기준 시각 미제공')
  expect(text).not.toContain('가격 기준')
})
