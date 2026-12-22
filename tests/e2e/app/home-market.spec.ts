import { test, expect } from '@playwright/test'

test('home ranks exact raw amounts, shares watchlist and hides unavailable indices', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 820 })
  const asOf = '2026-12-21T06:30:00Z'
  const rows = ['005930', '000660', '035420', '005380', '035720', '373220'].map(
    (symbol, i) => ({
      symbol,
      price: '72400',
      changeRate: String(3 - i),
      turnover: String(9999999999999999n + BigInt(i)),
      volume: String(100 - i),
      marketCap: '2220000000000',
      asOf,
    }),
  )
  await page.route('**/api/v1/market/ranking', (route) =>
    route.fulfill({ json: { rows } }),
  )
  await page.route('**/api/v1/market/indices', (route) =>
    route.fulfill({ status: 503, json: {} }),
  )
  await page.addInitScript(() =>
    localStorage.setItem('imhear.watchlist.v1', '[]'),
  )
  await page.goto('/home')
  const board = page.getByRole('region', { name: '실시간 차트' })
  const favorites = page.getByRole('region', { name: '관심종목', exact: true })
  await expect(page.getByText('지수를 불러오지 못했어요.')).toBeVisible()
  await expect(board.locator('li').first()).toContainText('상태 미확인')
  await expect(board.locator('li').first()).toContainText('LG에너지솔루션')
  await board.getByRole('button', { name: '거래량' }).click()
  await expect(board.locator('li').first()).toContainText('삼성전자')
  await board.getByRole('button', { name: '삼성전자 관심 종목 추가' }).click()
  await expect(favorites.locator('li')).toHaveCount(1)
  await expect(favorites.locator('li')).toContainText('72,400원')
  await board.getByRole('button', { name: '급하락' }).click()
  await expect(board.locator('li').first()).toContainText('LG에너지솔루션')
  await expect
    .poll(() =>
      board
        .locator('img')
        .evaluateAll(
          (list) =>
            list.filter((img) => (img as HTMLImageElement).naturalWidth > 0)
              .length,
        ),
    )
    .toBe(6)
  const breadth = page.locator('.breadth')
  await expect(breadth).toBeHidden()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(breadth).toBeVisible()
  await expect(breadth.locator('dd')).toHaveText(['3개', '1개', '2개'])
  await page.setViewportSize({ width: 360, height: 820 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})

test('ranking separates delayed quotes, invalid times and request failures without live price announcements', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ theme: 'dark' }),
    ),
  )
  await page.setViewportSize({ width: 390, height: 1300 })
  let failed = false
  let requests = 0
  const rows = ['005930', '000660', '035420', '005380', '035720', '373220'].map(
    (symbol, i) => ({
      symbol,
      price: '72400',
      changeRate: String(3 - i),
      turnover: String(100 - i),
      volume: '200',
      marketCap: '2200000000000',
      asOf: '2026-12-21T06:30:00Z',
      status: ['fresh', 'stale', 'future', 'bad', 'fresh', 'fresh'][i],
    }),
  )
  await page.route('**/api/v1/market/ranking', (route) => {
    requests++
    return failed
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({ json: { rows } })
  })
  await page.route('**/api/v1/market/indices', (route) =>
    route.fulfill({ status: 503, json: {} }),
  )
  await page.goto('/home')
  const board = page.getByRole('region', { name: '실시간 차트' })
  const links = board.locator('li a')
  await expect(links.first()).toContainText('72,400원')
  expect(await board.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
  await expect(links.first()).toHaveAccessibleName(/최신 시세/)
  await expect(links.nth(1)).toHaveAccessibleName(/시세 지연/)
  await expect(links.nth(1)).toHaveAttribute('data-narration', /시세 지연/)
  await expect(links.nth(2)).toContainText('미래 시각')
  await expect(links.nth(3)).toContainText('상태 미확인')
  await expect(board.locator('ol [aria-live],ol [role=status]')).toHaveCount(0)
  await expect(board).toContainText('15:30')
  expect(requests).toBe(1)
  failed = true
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  )
  await expect(board.getByRole('status')).toContainText('갱신 실패')
  await expect(links.first()).not.toHaveAccessibleName(/최신 시세/)
  failed = false
  rows.forEach((row) => {
    row.status = 'stale'
    row.asOf = '2026-12-18T06:30:00Z'
  })
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  )
  await expect(board.getByRole('status')).toHaveCount(0)
  await expect(links.first()).toHaveAccessibleName(/시세 지연/)
  await expect(board).toContainText('12. 18.')
  await links.first().click()
  await expect(page).toHaveURL(/stocks\/005930/)
})
