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

export type Listing = Pick<
  Stock,
  'symbol' | 'name' | 'market' | 'initial' | 'color'
>
const extra = new Map<string, Listing>()
export function registerListings(rows: Listing[]) {
  for (const row of rows) {
    if (
      /^[A-Z0-9]{6}$/.test(row.symbol) &&
      row.name &&
      ['코스피', '코스닥'].includes(row.market)
    ) {
      extra.set(row.symbol, {
        ...row,
        initial: row.initial || row.name.slice(0, 2),
        color: row.color || '#23567C',
      })
    }
  }
}
export const onDemand = (symbol: string) => extra.has(symbol)
export const validListing = (symbol: string) =>
  /^\d{6}$/.test(symbol) || onDemand(symbol)
export async function loadListings() {
  if (!import.meta.env.DEV || import.meta.env.MODE !== 'recording') return
  const response = await fetch('/api/capture/catalog', {
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new Error('종목 목록 조회 실패')
  const rows: unknown = await response.json()
  if (!Array.isArray(rows)) throw new Error('종목 목록 형식 오류')
  for (const row of rows) {
    if (
      typeof row?.symbol !== 'string' ||
      !/^[A-Z0-9]{6}$/.test(row.symbol) ||
      typeof row.name !== 'string' ||
      !row.name ||
      !['코스피', '코스닥'].includes(row.market) ||
      stocks.some((s) => s.symbol === row.symbol)
    )
      continue
    extra.set(row.symbol, {
      symbol: row.symbol,
      name: row.name,
      market: row.market,
      initial: row.name.slice(0, 2),
      color: '#23567C',
    })
  }
}
export function findStock(symbol: string): Listing | undefined {
  if (extra.has(symbol)) return extra.get(symbol)

  return stocks.find((stock) => stock.symbol === symbol)
}
export function searchStocks(query: string): Listing[] {
  const normalized = query.trim().toLocaleLowerCase('ko-KR')
  return [...stocks, ...extra.values()].filter((stock) =>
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
