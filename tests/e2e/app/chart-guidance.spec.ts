import { expect, test } from '@playwright/test'
import { barsFixture, quoteFixture } from './fixtures'

test('list retry failure keeps the original sample disclosure and source time', async ({
  page,
}) => {
  await page.clock.install()
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    ),
  )
  let failed = false
  await page.route('**/api/v1/quotes/*', (route) =>
    route.fulfill(
      failed
        ? { status: 503, json: { code: 'MARKET_UNAVAILABLE' } }
        : {
            json: quoteFixture(
              new URL(route.request().url()).pathname.split('/').at(-1)!,
            ),
          },
    ),
  )
  await page.goto('/search')
  const stock = page.locator('.stock-link').filter({ hasText: '삼성전자' })
  await expect(stock).toContainText('예시')
  failed = true
  await page.clock.fastForward(5000)
  await expect(stock).toContainText('갱신 실패')
  await expect(stock).toContainText('예시')
  await expect(stock).toContainText('12. 1.')
  await expect(stock).toContainText('10:30 KST')
})

test('trend speech matches the visible observed interval and states history limits', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    )
    Object.assign(window, {
      __trendSpoken: [] as string[],
      SpeechSynthesisUtterance: class {
        constructor(public text: string) {}
      },
    })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel() {},
        speak(u: { text: string }) {
          ;(
            window as unknown as { __trendSpoken: string[] }
          ).__trendSpoken.push(u.text)
        },
      },
    })
  })
  await page.route('**/api/v1/quotes/*', (route) =>
    route.fulfill({ json: quoteFixture() }),
  )
  await page.route('**/api/v1/bars/*', (route) =>
    route.fulfill({ json: barsFixture(new URL(route.request().url())) }),
  )
  await page.goto('/stocks/005930')
  const region = page.getByRole('region', { name: '구간 소리 재생' })
  const summary = region.locator('.trend-detail')
  await expect(summary).toBeHidden()
  await region.locator('summary').click()
  await expect(summary).toContainText('시가')
  await expect(summary).toContainText('1일 전체의 경향은 아니에요')
  await page.getByRole('button', { name: '경향 읽기', exact: true }).click()
  expect(
    await page.evaluate(() =>
      (window as unknown as { __trendSpoken: string[] }).__trendSpoken.at(-1),
    ),
  ).toBe(await summary.textContent())
  await page.getByRole('button', { name: '3개월', exact: true }).click()
  await expect(page.locator('#trend-title + p')).toContainText(
    '차트 조회에 실패해 경향을 확인할 수 없어요',
  )
})

test('list and detail use the same Spring price and unavailable symbols have no sample price', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    ),
  )
  await page.route('**/api/v1/quotes/*', (route) =>
    route.fulfill(
      route.request().url().endsWith('/005930')
        ? { json: { ...quoteFixture('005930', 'stale'), price: '190900' } }
        : { status: 404, json: { code: 'QUOTE_NOT_FOUND' } },
    ),
  )
  await page.route('**/api/v1/bars/*', (route) =>
    route.fulfill({
      json: barsFixture(new URL(route.request().url()), '005930', false),
    }),
  )
  await page.goto('/search')
  const samsung = page.locator('.stock-link').filter({ hasText: '삼성전자' })
  await expect(samsung).toContainText('190,900원')
  const nameBounds = await samsung
    .locator('.stock-identity strong')
    .boundingBox()
  expect(nameBounds?.height).toBeLessThanOrEqual(54)
  await expect(
    page.locator('.stock-link').filter({ hasText: 'SK하이닉스' }),
  ).toContainText('시세 확인 불가')
  await samsung.click()
  await expect(page.locator('.stock-price')).toHaveText('190,900원')
})

test('live tones require activation and remain stopped after the navbar stop action', async ({
  page,
}) => {
  await page.clock.install()
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    )
    const state = { tones: 0 }
    class Context {
      currentTime = 0
      destination = {}
      async resume() {}
      createOscillator() {
        return {
          frequency: { value: 0 },
          connect() {
            return this
          },
          start() {
            state.tones++
          },
          stop() {},
          disconnect() {},
          onended: null,
        }
      }
      createGain() {
        return {
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect() {
            return this
          },
          disconnect() {},
        }
      }
    }
    Object.assign(window, { AudioContext: Context, __toneState: state })
  })
  let price = 100
  await page.route('**/api/v1/quotes/*', async (route) => {
    const quote = {
      ...quoteFixture('005930', 'fresh'),
      price: String(price),
      asOf: new Date(await page.evaluate(() => Date.now())).toISOString(),
    }
    price += 5
    await route.fulfill({ json: quote })
  })
  await page.route('**/api/v1/bars/*', (route) =>
    route.fulfill({
      json: {
        ...barsFixture(new URL(route.request().url()), '005930', false),
        bars: [],
      },
    }),
  )
  await page.goto('/stocks/005930')
  await expect(page.locator('.stock-price')).toHaveText('100원')
  const tones = () =>
    page.evaluate(
      () =>
        (window as unknown as { __toneState: { tones: number } }).__toneState
          .tones,
    )
  expect(await tones()).toBe(0)
  await page
    .getByRole('button', { name: '시세 변화음 시작', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: '시세 변화음 켜짐', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.clock.fastForward(5000)
  await expect(page.locator('.stock-price')).toHaveText('105원')
  await expect.poll(tones).toBe(1)
  await page
    .getByRole('button', { name: '모든 소리 중지', exact: true })
    .click()
  await page.clock.fastForward(5000)
  await expect(page.locator('.stock-price')).toHaveText('110원')
  expect(await tones()).toBe(1)
  await expect(
    page.getByRole('button', { name: '시세 변화음 시작', exact: true }),
  ).toHaveAttribute('aria-pressed', 'false')
})
