import type { Stock, Candle } from '../types/stock.types'

export const stocks: Stock[] = [
  {
    symbol: '005930',
    name: '삼성전자',
    initial: '삼성',
    color: '#1248AB',
    price: '72300',
    change: '900',
    changeRate: '1.26',
    direction: 'up',
    market: '코스피 · 전기전자',
    asOf: '2026-12-01T01:30:00Z',
    sample: true,
  },
  {
    symbol: '000660',
    name: 'SK하이닉스',
    initial: 'SK',
    color: '#BB232A',
    price: '185400',
    change: '2400',
    changeRate: '1.31',
    direction: 'up',
    market: '코스피 · 반도체',
    asOf: '2026-12-01T01:30:00Z',
    sample: true,
  },
  {
    symbol: '035420',
    name: 'NAVER',
    initial: 'N',
    color: '#16753F',
    price: '205000',
    change: '-2500',
    changeRate: '-1.20',
    direction: 'down',
    market: '코스피 · 인터넷',
    asOf: '2026-12-01T01:30:00Z',
    sample: true,
  },
  {
    symbol: '005380',
    name: '현대차',
    initial: '현대',
    color: '#183C62',
    price: '224500',
    change: '3500',
    changeRate: '1.58',
    direction: 'up',
    market: '코스피 · 자동차',
    asOf: '2026-12-01T01:30:00Z',
    sample: true,
  },
  {
    symbol: '035720',
    name: '카카오',
    initial: 'k',
    color: '#725919',
    price: '41800',
    change: '-650',
    changeRate: '-1.53',
    direction: 'down',
    market: '코스피 · 인터넷',
    asOf: '2026-12-01T01:30:00Z',
    sample: true,
  },
  {
    symbol: '373220',
    name: 'LG에너지솔루션',
    initial: 'LG',
    color: '#982C62',
    price: '392000',
    change: '4000',
    changeRate: '1.03',
    direction: 'up',
    market: '코스피 · 이차전지',
    asOf: '2026-12-01T01:30:00Z',
    sample: true,
  },
]

export function findStock(symbol: string): Stock | undefined {
  return stocks.find((stock) => stock.symbol === symbol)
}
export function searchStocks(query: string): Stock[] {
  const normalized = query.trim().toLocaleLowerCase('ko-KR')
  return stocks.filter((stock) =>
    `${stock.name} ${stock.symbol}`
      .toLocaleLowerCase('ko-KR')
      .includes(normalized),
  )
}

// Deterministic UI fixtures, not KIS history. Prices and volumes are illustrative.
const closes = [
  71100, 71300, 71200, 71500, 71400, 71700, 71600, 71500, 71800, 72000, 71900,
  71800, 72100, 72000, 72200, 72100, 71900, 72000, 72200, 72100, 72300, 72200,
  72400, 72300,
]
export function sampleCandles(stock: Stock): Candle[] {
  const factor = Number(stock.price) / 72300
  return closes.map((close, index) => ({
    time: `2026-12-01T01:${String(index + 7).padStart(2, '0')}:00Z`,
    open: Math.round((closes[index - 1] ?? 71000) * factor),
    close: Math.round(close * factor),
    high: Math.round(
      (Math.max(close, closes[index - 1] ?? 71000) + 130) * factor,
    ),
    low: Math.round(
      (Math.min(close, closes[index - 1] ?? 71000) - 120) * factor,
    ),
    volume: 12000 + ((index * 3349) % 33000),
  }))
}
