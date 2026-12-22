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
  gapBefore?: 'none' | 'closed' | 'unknown'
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
