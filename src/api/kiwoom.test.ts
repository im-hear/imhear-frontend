import { afterEach, expect, it, vi } from 'vitest'
import { getQuote, getBars, parseStreamQuote } from './market'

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
}
export const restQuote = {
  ...tick,
  eventId: tick.sourceEventId,
  policyVersion: 'provisional-v1',
  previousClose: null,
  chartAsOf: null,
}
afterEach(() => vi.unstubAllGlobals())
function respond(body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body))),
  )
}
it('reads Kiwoom tick identity and ordering without changing the source time', async () => {
  respond(restQuote)
  expect(await getQuote('005930')).toEqual(restQuote)
})
it('accepts unordered Kiwoom REST only as unverified', async () => {
  const rest = {
    ...restQuote,
    source: 'kiwoom-rest-price',
    asOf: null,
    status: 'unverified',
    sourceEventId: null,
    orderKey: null,
  }
  respond(rest)
  expect(await getQuote('005930')).toEqual(rest)
})
it('validates the SSE DTO without requiring REST-only fields', () => {
  expect(parseStreamQuote(tick, '005930', tick.dataset)).toEqual(tick)
})
it.each([
  { ...tick, dataset: 'live-paper' },
  { ...tick, symbol: '000660' },
  { ...tick, orderKey: 123 },
  { ...tick, orderKey: '9'.repeat(35) },
  { ...tick, sourceEventId: null },
  { ...tick, price: '0' },
  { ...tick, source: 'kiwoom-rest-price' },
  { ...tick, sample: true },
  { ...tick, asOf: 'invalid' },
])('rejects mismatched or malformed stream data', (value) => {
  expect(() => parseStreamQuote(value, '005930', tick.dataset)).toThrow()
})
it('rejects a Kiwoom source in a KIS dataset at the REST boundary', async () => {
  respond({ ...restQuote, dataset: 'live-paper' })
  await expect(getQuote('005930')).rejects.toThrow()
})
it('reads Kiwoom REST bars with zero volume and integer-string revisions', async () => {
  const body = {
    schemaVersion: 1,
    dataset: tick.dataset,
    symbol: tick.symbol,
    start: '2026-12-10T00:00:00Z',
    end: '2026-12-10T00:01:00Z',
    intervalMinutes: 1,
    source: 'kiwoom-rest-minute',
    sample: false,
    coverage: 'unknown',
    bars: [
      {
        start: '2026-12-10T00:00:00Z',
        intervalSeconds: 60,
        open: '70000',
        high: '70000',
        low: '70000',
        close: '70000',
        volume: 0,
        revision: '1796860800000000',
        observedMinutes: 1,
        source: 'kiwoom-rest-minute',
        status: 'provisional',
        coverage: 'unknown',
      },
    ],
  }
  respond(body)
  expect(await getBars(tick.symbol, body.start, body.end, 1)).toEqual(body)
})
