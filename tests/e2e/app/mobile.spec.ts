import { expect, test, quoteFixture } from './fixtures'
import AxeBuilder from '@axe-core/playwright'

test('mobile agent uses a dedicated space between footer links without covering content', async ({
  page,
}) => {
  await page.goto('/home')
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    const footer = page.getByRole('navigation', { name: '하단 메뉴' })
    const agent = page.locator('.agent-fab')
    await expect(footer.getByRole('link')).toHaveCount(4)
    await expect(footer).not.toContainText('에이전트')
    await expect(agent).toHaveAccessibleName('투자 에이전트')
    await expect(agent).toHaveJSProperty('innerText', '')
    const navBox = await footer.boundingBox()
    const fabBox = await agent.boundingBox()
    expect(fabBox!.y).toBeGreaterThanOrEqual(navBox!.y)
    expect(fabBox!.y + fabBox!.height).toBeLessThanOrEqual(
      navBox!.y + navBox!.height,
    )
    expect(fabBox!.width).toBeGreaterThanOrEqual(48)
    expect(fabBox!.height).toBeGreaterThanOrEqual(48)
    expect(fabBox!.x + fabBox!.width / 2).toBeCloseTo(width / 2, 0)
    const links = footer.getByRole('link')
    const left = await links.nth(1).boundingBox()
    const right = await links.nth(2).boundingBox()
    expect(left!.x + left!.width).toBeLessThanOrEqual(fabBox!.x)
    expect(right!.x).toBeGreaterThanOrEqual(fabBox!.x + fabBox!.width)
  }
  await page.locator('.agent-fab').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('link'),
  ).toHaveCount(4)
  await expect(
    page.getByRole('navigation', { name: '하단 메뉴' }),
  ).not.toContainText('에이전트')
})

test('viewing settings stay independent after the simplified landing flow', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: '음성 모드로 시작' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('button', { name: '안내를 확인했어요' }).click()
  await page.goto('/settings')
  await expect(
    page.getByRole('button', { name: '음성 모드', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /어두운 고대비/ }).click()
  await page.goto('/home')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.goto('/settings')
  await page.getByRole('button', { name: '큰 글씨 모드', exact: true }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(
    page.getByRole('button', { name: '큰 글씨 모드', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('search, chart keyboard controls and order preview never submit a trade', async ({
  page,
}) => {
  const writes: string[] = []
  page.on('request', (request) => {
    if (
      request.method() !== 'GET' &&
      !request.url().endsWith('/api/v1/auth/refresh')
    )
      writes.push(request.url())
  })
  await page.goto('/search')
  await page.getByRole('searchbox').fill('005930')
  await page.getByRole('link', { name: /삼성전자/ }).click()
  await page.getByRole('slider', { name: '선택 봉 탐색' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('slider')).toHaveValue('22')
  await page.getByRole('button', { name: '차트 데이터 표' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(
    page.getByRole('button', { name: '모의 매수', exact: true }),
  ).toBeDisabled()
  await page.route('**/api/v1/auth/csrf', (route) =>
    route.fulfill({ json: { headerName: 'X-CSRF-TOKEN', token: 'fixture' } }),
  )
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED' } }),
  )
  await page.goto('/order/005930?side=buy')
  await expect(
    page.getByRole('heading', { name: '로그인이 필요해요' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: '초안 만들기' })).toHaveCount(0)
  expect(writes).toEqual([])
})

test('microphone is centered, closes with Escape and tool cancellation stays stopped', async ({
  page,
}) => {
  await page.goto('/home')
  await page
    .getByRole('link', { name: '투자 에이전트', exact: true })
    .last()
    .click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const mic = await dialog.locator('.three-d--mic').boundingBox()
  expect(mic).not.toBeNull()
  expect(Math.abs((mic?.x ?? 0) + (mic?.width ?? 0) / 2 - 195)).toBeLessThan(3)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByRole('heading', { name: '투자 에이전트', exact: true }),
  ).toBeFocused()
  let release!: () => void
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/v1/quotes/005930', async (route) => {
    await waiting
    await route.fulfill({ json: quoteFixture() })
  })
  await page
    .getByRole('textbox', { name: '투자 에이전트에게 질문하기' })
    .fill('삼성전자 현재가 알려줘')
  await page.getByRole('button', { name: '질문 보내기' }).click()
  await page
    .getByRole('button', { name: '요청 중지', exact: true })
    .first()
    .click()
  release()
  await expect(page.locator('.answer-text')).toContainText('요청을 중지했어요')
  await expect(page.locator('.tool-status')).toHaveText('중지됨')
})

test('a fresh quote links to the selected side without copying prices', async ({
  page,
}) => {
  const now = new Date().toISOString()
  await page.route('**/api/v1/quotes/005930', (route) =>
    route.fulfill({
      json: { ...quoteFixture('005930', 'fresh'), asOf: now, receivedAt: now },
    }),
  )
  await page.goto('/stocks/005930')
  await expect(page.getByRole('link', { name: '모의 매수' })).toHaveAttribute(
    'href',
    '/order/005930?side=buy',
  )
  await expect(page.getByRole('link', { name: '모의 매도' })).toHaveAttribute(
    'href',
    '/order/005930?side=sell',
  )
})

test('delayed prices do not allow an order entry', async ({ page }) => {
  await page.goto('/stocks/005930?state=stale')
  await expect(
    page.getByRole('heading', { name: '시세 업데이트가 지연되고 있어요' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: '모의 매수', exact: true }),
  ).toBeDisabled()
  await expect(
    page.getByRole('link', { name: '모의 매수', exact: true }),
  ).toHaveCount(0)
})

test('loading and missing quote states do not show a made-up current price', async ({
  page,
}) => {
  for (const state of ['loading', 'unavailable']) {
    await page.goto(`/stocks/005930?state=${state}`)
    await expect(page.locator('.stock-price')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: '모의 매수', exact: true }),
    ).toBeDisabled()
  }
})

test('Korean IME confirmation does not send a question', async ({ page }) => {
  await page.goto('/agent')
  const input = page.getByRole('textbox', {
    name: '투자 에이전트에게 질문하기',
  })
  await input.fill('삼성전자')
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
  await expect(page.locator('.user-message')).toHaveCount(0)
  await expect(input).toHaveValue('삼성전자')
  await input.press('Enter')
  await expect(page.locator('.user-message')).toHaveText('삼성전자')
})

test('aborted recognition cannot overwrite a newly started session', async ({
  page,
}) => {
  await page.addInitScript(() => {
    class RecognitionFixture {
      lang = ''
      continuous = false
      interimResults = false
      onresult:
        | ((event: {
            results: ArrayLike<ArrayLike<{ transcript: string }>>
          }) => void)
        | null = null
      onerror: ((event: { error: string }) => void) | null = null
      onend: (() => void) | null = null
      start() {}
      abort() {
        const lateError = this.onerror
        const lateEnd = this.onend
        setTimeout(() => {
          lateError?.({ error: 'aborted' })
          lateEnd?.()
        }, 120)
      }
    }
    Object.assign(window, { SpeechRecognition: RecognitionFixture })
  })
  await page.goto('/agent?voice=1')
  const dialog = page.getByRole('dialog')
  await expect(
    dialog.getByRole('heading', { name: '듣고 있어요' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: '듣기 중지' }).click()
  await dialog.getByRole('button', { name: '말하기 시작', exact: true }).click()
  await page.waitForTimeout(250)
  await expect(
    dialog.getByRole('heading', { name: '듣고 있어요' }),
  ).toBeVisible()
  await expect(dialog.getByRole('button', { name: '듣기 중지' })).toBeVisible()
})

test('search filters do not silently hide the watchlist after navigation', async ({
  page,
}) => {
  await page.goto('/search')
  await page.getByRole('searchbox').fill('not-a-stock')
  await page
    .getByRole('navigation', { name: '하단 메뉴' })
    .getByRole('link', { name: '관심', exact: true })
    .click()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(page.getByRole('link', { name: /삼성전자/ })).toBeVisible()
})

for (const width of [320, 390, 1440]) {
  for (const path of [
    '/home',
    '/search',
    '/stocks/005930',
    '/settings',
    '/agent',
    '/login',
    '/assets',
    '/news',
  ]) {
    test(`screens have no horizontal page overflow at ${width}px on ${path}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 960 })
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main h1').first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        `${width}px ${path}`,
      ).toBe(true)
    })
  }
}

test('large text reflows and fonts are served locally', async ({ page }) => {
  await page.goto('/settings')
  await page
    .getByRole('button', { name: '아주 크게, 200퍼센트', exact: true })
    .click()
  await page.goto('/home')
  await page.evaluate(() => document.fonts.ready)
  const layout = await page.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    overflow: Array.from(document.querySelectorAll('body *'))
      .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
      .map((el) => ({
        tag: el.tagName,
        class: el.className,
        right: el.getBoundingClientRect().right,
      })),
  }))
  await page.screenshot({
    path: 'test-results/screenshots/large-text-mobile.png',
    fullPage: true,
  })
  expect(layout.scrollWidth, JSON.stringify(layout)).toBeLessThanOrEqual(
    layout.width,
  )
  expect(
    await page.evaluate(() => document.fonts.check('18px Pretendard')),
  ).toBe(true)
})

test('light high-contrast text stays readable at the start of page entry animation', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', theme: 'light', autoHelp: false }),
    ),
  )
  await page.goto('/agent')
  await page
    .getByRole('heading', { name: '투자 에이전트', exact: true })
    .waitFor()
  await page.locator('.page-enter').evaluate((element) => {
    for (const animation of element.getAnimations()) {
      animation.pause()
      animation.currentTime = 0
    }
  })
  const result = await new AxeBuilder({ page })
    .withRules(['color-contrast'])
    .analyze()
  expect(
    result.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({
        target: n.target,
        summary: n.failureSummary,
      })),
    })),
  ).toEqual([])
})

test('mobile screens pass automated WCAG checks in all three themes', async ({
  page,
}) => {
  test.setTimeout(90000)
  for (const theme of [
    '기본 밝고 차분하게',
    '밝은 고대비 또렷한 글자와 경계',
    '어두운 고대비 어두운 배경, 밝은 글자',
  ]) {
    await page.goto('/settings')
    await page.getByRole('button', { name: theme }).click()
    for (const path of [
      '/home',
      '/stocks/005930',
      '/agent',
      '/login',
      '/settings',
    ]) {
      await page.goto(path)
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        result.violations,
        `${theme} ${path}: ${JSON.stringify(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })))}`,
      ).toEqual([])
    }
  }
})

test('capture implementation screens and reject runtime errors', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/home')
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: 'test-results/screenshots/home-mobile.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({
    path: 'test-results/screenshots/home-desktop.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/agent?voice=1')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.screenshot({ path: 'test-results/screenshots/voice-mobile.png' })
  expect(errors).toEqual([])
})

test('stock names and codes fit at intermediate magnification on narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', fontScale: 1.25 }),
    ),
  )
  for (const path of ['/search', '/watchlist']) {
    await page.goto(path)
    const rows = page.locator('.stock-identity')
    await expect(rows.first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    expect(
      await rows.evaluateAll((items) =>
        items.every((item) => item.scrollWidth <= item.clientWidth),
      ),
    ).toBe(true)
  }
})
