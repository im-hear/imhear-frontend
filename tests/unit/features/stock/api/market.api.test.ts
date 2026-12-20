import { afterEach, describe, expect, it, vi } from 'vitest'
import { getQuote, getBars } from '@/features/stock/api/market.api'

const quote = {
  schemaVersion: 1,
  dataset: 'live-paper',
  symbol: '005930',
  price: '123456',
  currency: 'KRW',
  asOf: '2026-12-03T00:00:00Z',
  receivedAt: '2026-12-03T00:00:02Z',
  eventId: 'a'.repeat(64),
  source: 'kis-ticks',
  status: 'stale',
  coverage: 'unknown',
  sample: false,
  maxAgeSeconds: 30,
  policyVersion: 'provisional-v1',
  previousClose: null,
}
afterEach(() => vi.unstubAllGlobals())
it('keeps a REST quote without an invented source time', async () => {
  const rest = {
    ...quote,
    source: 'kis-rest-price',
    asOf: null,
    status: 'unverified',
    chartAsOf: '2026-12-04T06:30:00Z',
  }
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify(rest))),
  )
  expect(await getQuote('005930')).toEqual(rest)
})
describe('market API boundary', () => {
  it('preserves source price and time, never substituting a UI fixture', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(quote), {
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetcher)
    expect(await getQuote('005930')).toEqual(quote)
    const sent = fetcher.mock.calls[0]?.[0] as Request
    expect(new URL(sent.url).pathname).toBe('/api/v1/quotes/005930')
    expect(sent.cache).toBe('no-store')
    expect(sent.headers.get('Accept')).toBe('application/json')
  })
  it.each([
    { ...quote, symbol: '000660' },
    { ...quote, price: 'NaN' },
    { ...quote, asOf: '2026-12-03T00:00:00' },
    { ...quote, schemaVersion: 2 },
    { ...quote, dataset: 'replay-test', sample: false },
  ])('rejects a mismatched or invalid quote', async (body) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify(body))),
    )
    await expect(getQuote('005930')).rejects.toThrow()
  })
  it('keeps missing data separate from an unavailable server', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('{"code":"QUOTE_NOT_FOUND"}', { status: 404 }),
        ),
    )
    await expect(getQuote('005930')).rejects.toMatchObject({
      code: 'QUOTE_NOT_FOUND',
    })
  })
  it('rejects the SPA document returned instead of JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>app</html>')),
    )
    await expect(getQuote('005930')).rejects.toThrow()
  })
  it('preserves incomplete chart coverage and never fills missing bars', async () => {
    const body = {
      schemaVersion: 1,
      dataset: 'live-paper',
      symbol: '005930',
      start: '2026-12-03T00:00:00Z',
      end: '2026-12-03T00:05:00Z',
      intervalMinutes: 5,
      source: 'kis-ticks',
      coverage: 'unknown',
      sample: false,
      bars: [
        {
          start: '2026-12-03T00:00:00Z',
          intervalSeconds: 300,
          open: '90',
          high: '120',
          low: '90',
          close: '120',
          volume: 3,
          revision: 'a'.repeat(64),
          observedMinutes: 2,
          source: 'kis-ticks',
          status: 'provisional',
          coverage: 'unknown',
        },
      ],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify(body))),
    )
    const result = await getBars('005930', body.start, body.end, 5)
    expect(result.bars).toHaveLength(1)
    expect(result.bars[0]?.observedMinutes).toBe(2)
  })
})
