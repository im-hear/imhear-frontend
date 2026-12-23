import { test as base, expect } from '@playwright/test'
import {
  findStock,
  sampleCandles,
  stocks,
} from '../../../src/features/stock/utils/stockCatalog'

export function quoteFixture(symbol = '005930', state = 'sample') {
  const stock = findStock(symbol)!
  return {
    schemaVersion: 1,
    dataset: state === 'sample' ? 'replay-browser' : 'live-paper',
    symbol,
    price: stock.price,
    currency: 'KRW',
    asOf: stock.asOf,
    receivedAt: stock.asOf,
    eventId: 'a'.repeat(64),
    source: 'kis-ticks',
    status: state,
    coverage: 'unknown',
    sample: state === 'sample',
    maxAgeSeconds: 30,
    policyVersion: 'provisional-v1',
    previousClose: null,
  }
}
export function barsFixture(url: URL, symbol = '005930', sample = true) {
  const interval = Number(url.searchParams.get('intervalMinutes'))
  const candles = sampleCandles(findStock(symbol)!)
  const groups = new Map<number, typeof candles>()
  for (const candle of candles) {
    const time =
      Math.floor(Date.parse(candle.time) / (interval * 60000)) *
      interval *
      60000
    groups.set(time, [...(groups.get(time) ?? []), candle])
  }
  return {
    schemaVersion: 1,
    dataset: sample ? 'replay-browser' : 'live-paper',
    symbol,
    start: url.searchParams.get('start'),
    end: url.searchParams.get('end'),
    intervalMinutes: interval,
    source: 'kis-ticks',
    coverage: 'unknown',
    sample,
    bars: [...groups].map(([time, members]) => ({
      start: new Date(time).toISOString(),
      intervalSeconds: interval * 60,
      open: String(members[0]!.open),
      high: String(Math.max(...members.map((c) => c.high))),
      low: String(Math.min(...members.map((c) => c.low))),
      close: String(members.at(-1)!.close),
      volume: members.reduce((sum, c) => sum + c.volume, 0),
      revision: 'a'.repeat(64),
      observedMinutes: members.length,
      source: 'kis-ticks',
      status: 'provisional',
      coverage: 'unknown',
    })),
  }
}
// Existing UI tests use explicit network fixtures, never production fallbacks.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('**/api/v1/market/stocks?*', async (route) => {
      const params = new URL(route.request().url()).searchParams
      const query = (params.get('query') ?? '')
        .trim()
        .toLocaleLowerCase('ko-KR')
      const pageNumber = Number(params.get('page') ?? 0)
      const size = Number(params.get('size') ?? 20)
      const matches = stocks.filter((stock) =>
        `${stock.name} ${stock.symbol}`
          .toLocaleLowerCase('ko-KR')
          .includes(query),
      )
      await route.fulfill({
        json: {
          items: matches.slice(pageNumber * size, (pageNumber + 1) * size),
          total: matches.length,
        },
      })
    })
    await page.route('**/api/v1/quotes/*', async (route) => {
      const state = new URL(page.url()).searchParams.get('state') || 'sample'
      if (state === 'loading') return
      if (state === 'unavailable')
        return route.fulfill({ status: 404, json: { code: 'QUOTE_NOT_FOUND' } })
      if (state === 'error')
        return route.fulfill({
          status: 503,
          json: { code: 'MARKET_UNAVAILABLE' },
        })
      const symbol = new URL(route.request().url()).pathname.split('/').at(-1)!
      await route.fulfill({ json: quoteFixture(symbol, state) })
    })
    await page.route('**/api/v1/bars/*', async (route) => {
      const url = new URL(route.request().url())
      await route.fulfill({
        json: barsFixture(
          url,
          url.pathname.split('/').at(-1)!,
          !new URL(page.url()).searchParams.get('state'),
        ),
      })
    })
    await use(page)
  },
})
export { expect }
