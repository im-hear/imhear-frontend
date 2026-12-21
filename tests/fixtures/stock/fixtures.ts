import type {
  StreamQuote,
  MarketQuote,
} from '../../../src/features/stock/api/market.api'
export const tick = {
  schemaVersion: 1,
  dataset: 'live-kiwoom-paper',
  symbol: '005930',
  price: '70000',
  currency: 'KRW',
  asOf: '2026-12-10T00:00:00Z',
  receivedAt: '2026-12-10T00:00:01Z',
  sourceEventId: 'a'.repeat(64),
  orderKey: '202612100000000000000000000000000100',
  source: 'kiwoom-ticks',
  status: 'fresh',
  coverage: 'unknown',
  sample: false,
  maxAgeSeconds: 30,
} satisfies StreamQuote
export const restQuote = {
  ...tick,
  eventId: tick.sourceEventId,
  policyVersion: 'provisional-v1',
  previousClose: null,
  chartAsOf: null,
} satisfies MarketQuote
