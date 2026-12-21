import { test, expect } from '@playwright/test'

test('financial tool renders the API result and its source without a sample badge', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false }),
    ),
  )
  await page.route('**/api/v1/quotes/005930', (route) =>
    route.fulfill({
      json: {
        schemaVersion: 1,
        dataset: 'live-paper',
        symbol: '005930',
        price: '190900',
        currency: 'KRW',
        asOf: null,
        chartAsOf: null,
        receivedAt: '2026-12-06T08:00:00Z',
        eventId: 'a'.repeat(64),
        source: 'kis-rest-price',
        status: 'unverified',
        coverage: 'unknown',
        sample: false,
        maxAgeSeconds: 30,
        policyVersion: 'provisional-v1',
        previousClose: null,
      },
    }),
  )
  await page.goto('/agent')
  await page.getByRole('button', { name: '삼성전자 현재가 알려줘' }).click()
  await expect(page.locator('.answer-text')).toContainText('190,900원')
  await expect(page.locator('.answer-text')).toContainText(
    '체결 기준 시각 미제공',
  )
  await expect(page.locator('.tool-status')).toHaveText('조회 완료')
  await expect(page.locator('.tool-card')).toContainText('KIS REST')
  await expect(page.locator('.tool-card')).not.toContainText(
    '실제 서버 호출 없음',
  )
})
