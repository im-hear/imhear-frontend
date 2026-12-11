export type Stock = {
  symbol: string
  name: string
  initial: string
  color: string
  price: string
  change: string
  changeRate: string
  direction: 'up' | 'down' | 'flat'
  asOf: string
  market: string
  sample: true
}
export type Candle = {
  status?: 'provisional'
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}
export type QuoteState =
  'sample' | 'loading' | 'stale' | 'error' | 'unavailable'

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

export type NewsItem = {
  id: string
  title: string
  category: string
  minutes: string
  summary: string
}
export const news: NewsItem[] = [
  {
    id: 'semiconductor',
    title: '반도체 산업, 어떤 지표를 살펴봐야 할까요?',
    category: '반도체',
    minutes: '3분 읽기',
    summary:
      '반도체 기업을 살펴볼 때는 제품 수요와 공급, 재고, 설비 투자 계획을 함께 확인해요. 하나의 지표만으로 주가의 방향을 단정하기는 어려워요. 이 글은 화면 구성을 위한 교육용 예시이며 실제 뉴스나 투자 조언이 아니에요.',
  },
  {
    id: 'disclosure',
    title: '공시에서 실적을 확인하는 방법',
    category: '투자 기초',
    minutes: '2분 읽기',
    summary:
      '기업이 발표하는 공시에서는 매출과 영업이익, 비교 기간을 함께 읽어보세요. 추정치와 확정치를 구분하고 실제 원문을 확인하는 습관이 중요해요. 현재는 공시 수집 서버가 연결되지 않은 화면 예시예요.',
  },
  {
    id: 'market',
    title: '주가와 거래량을 함께 읽어보세요',
    category: '시장 이해',
    minutes: '4분 읽기',
    summary:
      '거래량은 일정 기간 거래된 주식 수를 말해요. 가격 변화와 거래량은 서로 다른 정보예요. 이 예시는 금융 용어를 설명하며 실제 종목 추천이나 현재 시장의 분석을 제공하지 않아요.',
  },
]
