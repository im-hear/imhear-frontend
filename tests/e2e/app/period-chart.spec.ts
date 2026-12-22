import { test, expect } from '@playwright/test'
import { restQuote } from '../../fixtures/stock/fixtures'

const daily = {
  startDate: '2026-12-09',
  endDate: '2026-12-09',
  open: '70000',
  high: '72300',
  low: '69000',
  close: '71000',
  volume: 32100,
  observedDays: 1,
  partial: false,
  inProgress: false,
  status: 'provisional',
  fetchedAt: '2026-12-09T08:00:00Z',
}
const records = {
  DAY: [
    daily,
    {
      ...daily,
      startDate: '2026-12-10',
      endDate: '2026-12-10',
      close: '72000',
      fetchedAt: '2026-12-10T07:00:00Z',
      inProgress: true,
    },
  ],
  WEEK: [
    {
      ...daily,
      startDate: '2026-12-07',
      endDate: '2026-12-10',
      observedDays: 2,
      partial: true,
      inProgress: true,
    },
  ],
  MONTH: [
    {
      ...daily,
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      observedDays: 5,
      partial: true,
      inProgress: true,
    },
  ],
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-10T08:00:00Z'))
  await page.setViewportSize({ width: 320, height: 760 })
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    )
  })
  await page.route('**/api/v1/quotes/005930', (r) =>
    r.fulfill({ json: restQuote }),
  )
  await page.route('**/api/v1/quotes/*/stream', (r) =>
    r.fulfill({ status: 204 }),
  )
  await page.route('**/api/v1/bars/**', (r) => r.fulfill({ status: 503 }))
})
const data = {
  symbol: '005930',
  dataset: restQuote.dataset,
  start: '2026-09-10',
  end: '2026-12-10',
  schemaVersion: 1,
  source: 'kiwoom-rest-daily',
  coverage: 'unknown',
  adjusted: false,
  currency: 'KRW',
}
test('explores day, week and month using the keyboard and mobile table', async ({
  page,
}) => {
  await page.route('**/api/v1/charts/005930?*', (r) => {
    const interval = new URL(r.request().url()).searchParams.get(
      'interval',
    ) as keyof typeof records
    return r.fulfill({ json: { ...data, interval, bars: records[interval] } })
  })
  await page.goto('/stocks/005930')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await button('3개월').click()
  const selected = page.locator('.selected-candle')
  await expect(selected).toContainText('72,000원')
  await expect(button('일봉')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#trend-title + p')).toContainText('2,000원 상승')
  await page.getByRole('slider', { name: '선택 봉 탐색' }).press('ArrowLeft')
  await expect(selected).toContainText('2026-12-09')
  await button('다음 봉').click()
  await expect(selected).toContainText('32,100주')
  await button('주봉').click()
  await expect(selected).toContainText('2일 관측 · 부분 집계 · 진행 중')
  await button('월봉').click()
  await expect(selected).toContainText('2026-12-01 ~ 2026-12-10')
  await button('차트 데이터 표').click()
  await expect(page.getByRole('table')).toContainText('5일 관측')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
  await button('1일').click()
  await expect(page.locator('.history')).toHaveCount(0)
})
test('retries only history and distinguishes empty history from storage failures', async ({
  page,
}) => {
  let count = 0
  await page.route('**/api/v1/charts/**', (r) =>
    ++count === 1
      ? r.fulfill({ status: 503, json: { code: 'DEPENDENCY_UNAVAILABLE' } })
      : r.fulfill({ json: { ...data, interval: 'DAY', bars: [] } }),
  )
  await page.goto('/stocks/005930')
  await page.getByRole('button', { name: '3개월', exact: true }).click()
  await expect(page.getByText(/장기 차트를 불러오지 못했어요/)).toBeVisible()
  await page.getByRole('button', { name: '차트 다시 확인' }).click()
  await expect(page.getByText('해당 기간에 수집된 일봉이 없어요')).toBeVisible()
  await expect(page.locator('.stock-price')).toHaveText('70,000원')
  expect(count).toBe(2)
})

test('renders three months of observations at double text size', async ({
  page,
}) => {
  const bars = Array.from({ length: 92 }, (_, i) => {
    const date = new Date(Date.parse(data.start) + 86400000 * i)
    const day = date.toISOString().slice(0, 10)
    return {
      ...daily,
      startDate: day,
      endDate: day,
      fetchedAt: date.toISOString(),
    }
  }).filter((b) => ![0, 6].includes(new Date(b.startDate).getUTCDay()))
  await page.route('**/api/v1/charts/**', (r) =>
    r.fulfill({ json: { ...data, interval: 'DAY', bars } }),
  )
  await page.goto('/stocks/005930')
  await page.locator('.stock-price').waitFor()
  await page.addStyleTag({ content: 'html {font-size: 200% !important}' })
  const button = page.getByRole('button', { name: '3개월', exact: true })
  const elapsed = await button.evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        const start = performance.now()
        const observer = new MutationObserver(() => {
          if (!document.querySelector('.history svg rect')) return
          observer.disconnect()
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(performance.now() - start)),
          )
        })
        observer.observe(document.body, { subtree: true, childList: true })
        el.click()
      }),
  )
  console.log(
    'period chart',
    bars.length,
    'bars, click to second frame (ms)',
    elapsed,
  )
  await expect(page.locator('.history .candle-up rect')).toHaveCount(52)
  const scroll = page.locator('.history .scroll')
  await expect
    .poll(() => scroll.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0)
  await scroll.evaluate((el) => (el.scrollLeft = 0))
  await expect(page.locator('.history .window')).toContainText('1–52')
  expect(
    await page
      .locator('.history')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
})

test('period speech follows navigation only while reading', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      SpeechSynthesisUtterance: class {
        constructor(public text: string) {}
      },
    })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak(u: { text: string }) {
          document.body.dataset.spoken = u.text
        },
        cancel() {
          delete document.body.dataset.spoken
        },
      },
    })
  })
  await page.route('**/api/v1/charts/**', (r) =>
    r.fulfill({ json: { ...data, interval: 'DAY', bars: records.DAY } }),
  )
  await page.goto('/stocks/005930')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click()
  const body = page.locator('body')
  await click('3개월')
  await click('선택 봉 읽기')
  await expect(body).toHaveAttribute(
    'data-spoken',
    '2026년 12월 10일, 시가 칠만 원.',
  )
  await click('이전 봉')
  await expect(body).toHaveAttribute('data-spoken', /9일, 시가/)
  await click('상세 읽기')
  await click('다음 봉')
  await expect(body).toHaveAttribute(
    'data-spoken',
    /10일, 시가.*고가.*저가.*종가/,
  )
  await page
    .locator('.history')
    .getByRole('button', { name: '소리 중지' })
    .click()
  await click('이전 봉')
  await expect(body).not.toHaveAttribute('data-spoken', /시가/)
})

test('period candle clicks play directional tones and respect mute', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (
      this: OscillatorNode,
      when?: number,
    ) {
      document.body.dataset.tones =
        (document.body.dataset.tones ?? '') + this.frequency.value + ','
      start.call(this, when)
    }
  })
  await page.route('**/api/v1/charts/**', (r) =>
    r.fulfill({ json: { ...data, interval: 'DAY', bars: records.DAY } }),
  )
  await page.goto('/stocks/005930')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('3개월')
  const chart = page.locator('.history .scroll')
  const body = page.locator('body')
  await chart.click({ position: { x: 30, y: 80 } })
  await expect(body).toHaveAttribute('data-tones', '330,')
  await click('다음 봉')
  await expect(body).toHaveAttribute('data-tones', '330,660,')
  await click('차트 소리 끄기')
  await click('이전 봉')
  await expect(page.locator('.selected-candle')).toContainText('2026-12-09')
  await click('차트 소리 켜기')
  await page.getByRole('slider', { name: '선택 봉 탐색' }).press('ArrowRight')
  await expect(body).toHaveAttribute('data-tones', '330,660,660,')
})
