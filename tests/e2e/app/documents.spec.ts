import { expect, test } from './fixtures'
import AxeBuilder from '@axe-core/playwright'
import {
  newsFixture,
  disclosureFixture,
  documentPage,
} from '../../fixtures/news/documents'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    () =>
      !localStorage.getItem('imhear.preferences.v1') &&
      localStorage.setItem(
        'imhear.preferences.v1',
        JSON.stringify({ mode: 'large', autoHelp: false, screenReader: true }),
      ),
  )
})
test('keyboard focus shows the refresh button name and Escape dismisses it', async ({
  page,
}) => {
  await page.route('**/api/v1/news?**', (route) =>
    route.fulfill({ json: documentPage([newsFixture()]) }),
  )
  await page.goto('/news?symbol=005930&type=news')
  const refresh = page.getByRole('button', { name: '새로고침', exact: true })
  await expect(refresh).toBeVisible()
  await refresh.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(refresh).toBeFocused()
  const hint = page.locator('.focus-action-hint')
  await expect(hint).toHaveText('새로고침')
  await expect(hint).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(hint).toHaveCount(0)
  await expect(refresh).toBeFocused()
})

test('news shows source passage, safe original links, and date-only disclosures', async ({
  page,
}) => {
  await page.route('**/api/v1/news?**', (r) =>
    r.fulfill({ json: documentPage([newsFixture()]) }),
  )
  await page.route('**/api/v1/disclosures?**', (r) =>
    r.fulfill({ json: documentPage([disclosureFixture()]) }),
  )
  await page.goto('/news?symbol=005930&type=news')
  const input = page.getByRole('searchbox', {
    name: '회사명 또는 종목 코드',
    exact: true,
  })
  await expect(input).toHaveValue('')
  await expect(input).not.toHaveAttribute('placeholder')
  const story = page.getByRole('link', { name: /반도체 업황/ })
  await expect(story).toBeVisible({ timeout: 3000 })
  await expect(story).toHaveAttribute('href', 'https://example.test/news/a')
  await expect(story).toHaveAttribute('rel', 'noopener noreferrer')
  await expect(page.getByText('검색 설명', { exact: true })).toBeVisible()
  await expect(page.getByText('공급자가 제공한 검색 설명입니다.')).toBeVisible()
  await page.getByRole('button', { name: '공시', exact: true }).click()
  await expect(page.getByRole('link', { name: /분기보고서/ })).toBeVisible()
  await expect(page.locator('.document-feed time')).toHaveText('2026. 12. 14.')
  await expect(page.locator('.document-feed')).not.toContainText('00:00')
})
test('next-page failures preserve items and allow retry without repeating a cursor', async ({
  page,
}) => {
  let fail = true
  await page.route('**/api/v1/news?**', (r) => {
    const cursor = new URL(r.request().url()).searchParams.get('cursor')
    if (!cursor)
      return r.fulfill({ json: documentPage([newsFixture()], 'one') })
    if (fail)
      return r.fulfill({ status: 503, json: { code: 'DOCUMENTS_UNAVAILABLE' } })
    return r.fulfill({ json: documentPage([newsFixture('b')]) })
  })
  await page.goto('/news')
  await page.getByRole('button', { name: '더 보기', exact: true }).click()
  await expect(page.locator('.document-feed [role="status"]')).toContainText(
    '불러오지 못했어요',
  )
  await expect(page.locator('.document-list > li')).toHaveCount(1)
  fail = false
  await page.getByRole('button', { name: '다시 시도', exact: true }).click()
  await expect(page.locator('.document-list > li')).toHaveCount(2)
  await expect(
    page.getByRole('button', { name: '더 보기', exact: true }),
  ).toHaveCount(0)
})
test('stock tab uses its own symbol and loading/empty/error states are distinct', async ({
  page,
}) => {
  await page.route('**/api/v1/news?**', async (r) => {
    expect(new URL(r.request().url()).searchParams.get('symbol')).toBe('000660')
    await r.fulfill({ json: documentPage([], null, '000660') })
  })
  await page.goto('/stocks/000660')
  await page.getByRole('button', { name: '뉴스·공시', exact: true }).click()
  await expect(page.getByText('수집된 뉴스가 없어요.')).toBeVisible()
  await page.route('**/api/v1/disclosures?**', (r) =>
    r.fulfill({ status: 503, json: { code: 'DOCUMENTS_UNAVAILABLE' } }),
  )
  await page.getByRole('button', { name: '공시', exact: true }).click()
  await expect(page.locator('.document-feed [role="status"]')).toContainText(
    '불러오지 못했어요',
  )
  await expect(
    page.getByRole('button', { name: '다시 시도', exact: true }),
  ).toBeVisible()
})
test('changing a symbol clears stale articles and preserves keyboard form actions', async ({
  page,
}) => {
  await page.route('**/api/v1/news?**', (r) => {
    const code = new URL(r.request().url()).searchParams.get('symbol')!
    return r.fulfill({
      json: documentPage(
        [newsFixture(code === '005930' ? 'a' : 'b', code)],
        null,
        code,
      ),
    })
  })
  await page.goto('/news')
  await expect(page.locator('.document-list > li')).toHaveCount(1)
  await page
    .getByRole('searchbox', { name: '회사명 또는 종목 코드', exact: true })
    .fill('000660')
  await page
    .getByRole('searchbox', { name: '회사명 또는 종목 코드', exact: true })
    .press('Enter')
  await expect(page).toHaveURL(/symbol=000660/)
  await expect(page.locator('.document-list > li')).toHaveCount(1)
  await expect(page.locator('.document-list a')).toHaveAttribute(
    'href',
    'https://example.test/news/b',
  )
  await page.goBack()
  await expect(
    page.getByRole('searchbox', { name: '회사명 또는 종목 코드', exact: true }),
  ).toHaveValue('')
})
for (const mode of ['large', 'voice'])
  for (const theme of ['default', 'light', 'dark']) {
    test(`documents are accessible in ${mode}/${theme} and reflow at 320px`, async ({
      page,
    }) => {
      await page.addInitScript(
        ({ mode, theme }) =>
          localStorage.setItem(
            'imhear.preferences.v1',
            JSON.stringify({
              mode,
              theme,
              autoHelp: false,
              screenReader: true,
            }),
          ),
        { mode, theme },
      )
      await page.route('**/api/v1/news?**', (r) =>
        r.fulfill({ json: documentPage([newsFixture()]) }),
      )
      await page.goto('/news?symbol=005930&type=news')
      await expect(page.locator('.document-list > li')).toHaveCount(1)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      expect(
        (await new AxeBuilder({ page }).include('main').analyze()).violations,
      ).toEqual([])
      await page.setViewportSize({ width: 320, height: 844 })
      await page.evaluate(() =>
        document.documentElement.style.setProperty('--font-scale', '2'),
      )
      await expect(page.locator('.document-list a')).toBeVisible()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true)
    })
  }

test('tab and same-symbol Enter lookup keep focus and perform a new request', async ({
  page,
}) => {
  let calls = 0
  await page.route('**/api/v1/news?**', (r) => {
    calls++
    return r.fulfill({ json: documentPage([newsFixture()]) })
  })
  await page.route('**/api/v1/disclosures?**', (r) =>
    r.fulfill({ json: documentPage([disclosureFixture()]) }),
  )
  await page.goto('/news')
  await expect(page.locator('.document-list > li')).toHaveCount(1)
  const input = page.getByRole('searchbox', {
    name: '회사명 또는 종목 코드',
    exact: true,
  })
  await expect(input).toHaveValue('')
  await input.fill('005930')
  await input.press('Enter')
  await expect.poll(() => calls).toBe(2)
  await expect(input).toBeFocused()
  const filing = page.getByRole('button', { name: '공시', exact: true })
  await filing.focus()
  await filing.press('Enter')
  await expect(page.locator('.document-list a')).toContainText('분기보고서')
  await expect(filing).toBeFocused()
})
test('pagination keeps the same focused action through failure, retry and completion', async ({
  page,
}) => {
  let attempt = 0
  let release!: () => void
  await page.route('**/api/v1/news?**', async (r) => {
    if (!new URL(r.request().url()).searchParams.get('cursor'))
      return r.fulfill({ json: documentPage([newsFixture()], 'one') })
    attempt++
    if (attempt === 2)
      await new Promise<void>((resolve) => {
        release = resolve
      })
    return attempt === 1
      ? r.fulfill({ status: 503, json: { code: 'DOCUMENTS_UNAVAILABLE' } })
      : r.fulfill({ json: documentPage([newsFixture('b')]) })
  })
  await page.goto('/news')
  const more = page.getByRole('button', { name: '더 보기', exact: true })
  await more.focus()
  await more.press('Enter')
  const retry = page.getByRole('button', { name: '다시 시도', exact: true })
  await expect(retry).toBeVisible()
  await expect(retry).toBeFocused()
  await retry.press('Enter')
  await expect(
    page.getByRole('button', { name: '불러오는 중', exact: true }),
  ).toBeFocused()
  await expect.poll(() => typeof release).toBe('function')
  release()
  const top = page.getByRole('button', { name: '목록 처음으로', exact: true })
  await expect(top).toBeFocused()
  await top.press('Enter')
  await expect(page.locator('.document-list a').first()).toBeFocused()
})

test('home shows matched headlines, preserves symbol across links and separates provider errors', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 850 })
  await page.route('**/api/v1/news?**', (route) => {
    const url = new URL(route.request().url())
    const symbol = url.searchParams.get('symbol')!
    const article = {
      ...newsFixture('a', symbol),
      title:
        symbol === '005930' ? '삼성전자 실적 발표' : 'SK 하이닉스 신규 투자',
    }
    const unrelated = {
      ...newsFixture('b', symbol),
      title: '해외 증시 동향',
      summary: '삼성전자',
    }
    return route.fulfill({
      json: documentPage([unrelated, article], null, symbol),
    })
  })
  await page.route('**/api/v1/disclosures?**', (route) => {
    const symbol = new URL(route.request().url()).searchParams.get('symbol')
    return symbol === '005930'
      ? route.fulfill({ status: 503, json: { code: 'DOCUMENTS_UNAVAILABLE' } })
      : route.fulfill({
          json: documentPage(
            [{ ...disclosureFixture(), symbol, companyName: 'SK하이닉스' }],
            null,
            symbol!,
          ),
        })
  })
  await page.goto('/home')
  const panel = page.locator('.news-panel')
  await expect(
    panel.getByText('삼성전자 실적 발표', { exact: false }),
  ).toBeVisible()
  await expect(panel).not.toContainText('해외 증시 동향')
  await expect(panel.getByRole('status')).toContainText('불러오지 못했어요')
  await panel.getByRole('button', { name: 'SK하이닉스', exact: true }).click()
  await expect(panel).toContainText('SK 하이닉스 신규 투자')
  await expect(panel).not.toContainText('삼성전자 실적 발표')
  await expect(panel.getByRole('link', { name: /분기보고서/ })).toHaveAttribute(
    'rel',
    'noopener noreferrer',
  )
  await expect(
    panel.getByRole('button', { name: 'SK하이닉스 뉴스 최신 제목 듣기' }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await panel.getByRole('link', { name: '공시 더 보기' }).click()
  await expect(page).toHaveURL(/news\?symbol=000660&type=disclosures$/)
  await expect(page.locator('.document-feed')).toContainText('분기보고서')
})

test('retired story links lead to live company news and both document buttons use 3D icons', async ({
  page,
}) => {
  await page.route('**/api/v1/news?**', (r) =>
    r.fulfill({ json: documentPage([newsFixture()]) }),
  )
  await page.route('**/api/v1/disclosures?**', (r) =>
    r.fulfill({ json: documentPage([disclosureFixture()]) }),
  )
  await page.goto('/news/retired')
  await expect(page).toHaveURL(/\/news$/)
  const tabs = page.getByRole('group', { name: '자료 종류' })
  await expect(tabs.getByRole('button')).toHaveCount(2)
  await expect(tabs.locator('.three-d--news')).toBeVisible()
  await expect(tabs.locator('.three-d--disclosure')).toBeVisible()
  await tabs.getByRole('button', { name: '공시' }).click()
  await expect(page.locator('.document-feed')).toContainText('분기보고서')
})
