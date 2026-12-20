import { createServer, type ServerResponse } from 'node:http'
import { test, expect } from '@playwright/test'
import { tick, restQuote } from '../src/features/market/testing/fixtures'

const clients = new Map<ServerResponse, string>()
let port = 0,
  sequence = 100,
  price = '70000'
const payload = (symbol: string) => ({
  ...tick,
  symbol,
  price,
  orderKey: '20261210000000000000' + String(sequence).padStart(16, '0'),
})
const server = createServer((req, res) => {
  const symbol = req.url!.split('/').at(-1)!
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  })
  clients.set(res, symbol)
  res.write(`event: snapshot\ndata: ${JSON.stringify(payload(symbol))}\n\n`)
  res.on('close', () => clients.delete(res))
})
test.beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const address = server.address()
  if (!address || typeof address === 'string')
    throw new Error('No fixture port')
  port = address.port
})
test.afterAll(async () => {
  for (const res of clients.keys()) res.end()
  await new Promise<void>((r) => server.close(() => r()))
})
test.beforeEach(async ({ page }) => {
  sequence = 100
  price = '70000'
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    ),
  )
  await page.route('**/api/v1/quotes/*', (route) =>
    route.fulfill({
      json: { ...restQuote, symbol: route.request().url().split('/').at(-1) },
    }),
  )
  await page.route('**/api/v1/bars/*', (route) => {
    const url = new URL(route.request().url())
    return route.fulfill({
      json: {
        schemaVersion: 1,
        dataset: tick.dataset,
        symbol: url.pathname.split('/').at(-1),
        start: url.searchParams.get('start'),
        end: url.searchParams.get('end'),
        intervalMinutes: Number(url.searchParams.get('intervalMinutes')),
        source: 'kiwoom-ticks',
        coverage: 'unknown',
        sample: false,
        bars: [],
      },
    })
  })
  await page.route('**/api/v1/quotes/*/stream', (route) => {
    const code = new URL(route.request().url()).pathname.split('/').at(-2)
    return route.continue({ url: `http://127.0.0.1:${port}/${code}` })
  })
})
for (const title of ['주요 종목', '지금 살펴볼 종목']) {
  test(`${title} enters the common detail, streams a quote and cleans up`, async ({
    page,
  }) => {
    await page.goto('/home')
    const section = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    await section.getByRole('link').filter({ hasText: '삼성전자' }).click()
    await expect(page).toHaveURL(/\/stocks\/005930$/)
    await expect(page.getByTestId('quote-connection')).toContainText(
      '실시간 연결됨',
    )
    await expect(page.getByTestId('quote-source-time')).toContainText('키움')
    sequence = 101
    price = '71000'
    for (const [res, code] of clients)
      res.write(
        `event: quote.updated\ndata: ${JSON.stringify(payload(code))}\n\n`,
      )
    await expect(page.locator('.stock-price')).toHaveText('71,000원')
    await page.getByRole('link', { name: '종목 목록', exact: true }).click()
    await expect.poll(() => clients.size).toBe(0)
  })
}
test('recovers via a fresh snapshot and still shows stale source time', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  await expect(page.getByTestId('quote-connection')).toContainText(
    '실시간 연결됨',
  )
  for (const res of clients.keys()) res.end()
  await expect(page.getByTestId('quote-connection')).toContainText('다시 연결')
  sequence = 110
  price = '81000'
  await expect(page.locator('.stock-price')).toHaveText('81,000원')
  await expect(
    page.getByRole('heading', { name: '시세 업데이트가 지연되고 있어요' }),
  ).toBeVisible()
  await page.setViewportSize({ width: 320, height: 844 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: 'test-results/kiwoom-stream.png',
    fullPage: true,
  })
})
