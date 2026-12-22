import { test, expect } from '@playwright/test'
import { barsFixture, quoteFixture } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    )
    Object.assign(window, {
      __spoken: [] as string[],
      SpeechSynthesisUtterance: class {
        constructor(public text: string) {}
      },
    })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel() {},
        speak(utterance: { text: string }) {
          ;(window as unknown as { __spoken: string[] }).__spoken.push(
            utterance.text,
          )
        },
      },
    })
  })
})

test('mobile detail and speech use the same API snapshot, not the catalogue price', async ({
  page,
}) => {
  await page.route('**/api/v1/quotes/*', (route) =>
    route.fulfill({
      json: { ...quoteFixture('005930', 'stale'), price: '123456' },
    }),
  )
  await page.route('**/api/v1/bars/*', (route) =>
    route.fulfill({
      json: barsFixture(new URL(route.request().url()), '005930', false),
    }),
  )
  await page.goto('/stocks/005930')
  await expect(page.locator('.stock-price')).toHaveText('123,456원')
  await expect(page.getByTestId('quote-source-time')).toContainText(
    '2026년 12월 1일 10:30 KST',
  )
  await expect(
    page.getByTestId('quote-source-time').getByText(/마지막 체결/),
  ).toBeVisible()
  await page.getByRole('button', { name: '현재가 읽기', exact: true }).click()
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { __spoken: string[] }).__spoken.join(' '),
      ),
    )
    .toContain('십이만 삼천사백오십육 원')
  const narration = await page.evaluate(() =>
    (window as unknown as { __spoken: string[] }).__spoken.join(' '),
  )
  expect(narration).toContain('오전 10시 30분')
  expect(narration).not.toContain('72,300')
  await page
    .getByRole('button', { name: '차트 데이터 표', exact: true })
    .click()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(
    page.getByRole('button', { name: '모의 매수', exact: true }),
  ).toBeDisabled()
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
})

test('a server outage shows no fixture and retry fetches real data', async ({
  page,
}) => {
  let failed = true
  await page.route('**/api/v1/quotes/*', (route) =>
    route.fulfill(
      failed
        ? { status: 503, json: { code: 'MARKET_UNAVAILABLE' } }
        : { json: quoteFixture() },
    ),
  )
  await page.route('**/api/v1/bars/*', (route) =>
    route.fulfill({ json: barsFixture(new URL(route.request().url())) }),
  )
  await page.goto('/stocks/005930')
  await expect(
    page.getByRole('heading', {
      name: '시세를 불러오지 못했어요. 다시 확인해주세요.',
    }),
  ).toBeVisible()
  await expect(page.locator('.stock-price')).toHaveCount(0)
  failed = false
  await page
    .getByRole('button', { name: '시세 다시 확인', exact: true })
    .click()
  await expect(page.locator('.stock-price')).toHaveText('72,300원')
  await expect(
    page.getByRole('heading', { name: '파이프라인 예시 데이터예요' }),
  ).toBeVisible()
})

test('missing bars are separate from quote success and unsupported history is explicit', async ({
  page,
}) => {
  await page.route('**/api/v1/quotes/*', (route) =>
    route.fulfill({ json: quoteFixture() }),
  )
  await page.route('**/api/v1/bars/*', (route) =>
    route.fulfill({
      json: { ...barsFixture(new URL(route.request().url())), bars: [] },
    }),
  )
  await page.goto('/stocks/005930')
  await expect(page.locator('.stock-price')).toHaveText('72,300원')
  await expect(
    page.getByRole('heading', { name: '해당 기간에 수집된 분봉이 없어요' }),
  ).toBeVisible()
  await expect(page.getByRole('slider', { name: '선택 봉 탐색' })).toHaveCount(
    0,
  )
  await page.getByRole('button', { name: '3개월', exact: true }).click()
  await expect(
    page.getByRole('heading', {
      name: '이 시세에서는 장기 차트를 제공하지 않아요.',
    }),
  ).toBeVisible()
})

test('real Python storage → Spring → Vite → mobile integration', async ({
  page,
}) => {
  test.skip(
    process.env.MARKET_API_INTEGRATION !== 'true',
    'Requires seeded local Spring pipeline API',
  )
  await page.goto('/stocks/005930')
  await expect(page.locator('.stock-price')).toHaveText('120원')
  await expect(page.getByTestId('quote-source-time')).toContainText('09:02 KST')
  await page
    .getByRole('button', { name: '차트 데이터 표', exact: true })
    .click()
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(2)
  await expect(page.getByRole('table')).toContainText('120')
  await page.screenshot({
    path: 'test-results/pipeline-mobile.png',
    fullPage: true,
  })
})
