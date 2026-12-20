import { expect, test } from './fixtures'
import {
  newsFixture,
  disclosureFixture,
  documentPage,
} from '../../fixtures/news/documents'
import AxeBuilder from '@axe-core/playwright'
const companies = [
  { symbol: '005930', companyName: '삼성전자' },
  { symbol: '032830', companyName: '삼성생명' },
  { symbol: '000660', companyName: 'SK하이닉스' },
  { symbol: '035420', companyName: 'NAVER' },
  { symbol: '373220', companyName: 'LG에너지솔루션' },
]
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    () =>
      !localStorage.getItem('imhear.preferences.v1') &&
      localStorage.setItem(
        'imhear.preferences.v1',
        JSON.stringify({
          mode: 'large',
          screenReader: true,
          voiceHelpSeen: true,
        }),
      ),
  )
  await page.route('**/api/v1/companies?**', (r) => {
    const query = new URL(r.request().url()).searchParams.get('query')!
    const key = query.replace(/\s/g, '').toLowerCase()
    const items =
      key === '네이버'
        ? [companies[3]]
        : companies.filter((c) =>
            (c.companyName.toLowerCase() + c.symbol).includes(key),
          )
    return r.fulfill({ json: { query, items, hasMore: false } })
  })
  await page.route('**/api/v1/news?**', (r) => {
    const symbol = new URL(r.request().url()).searchParams.get('symbol')!
    return r.fulfill({
      json: documentPage(
        [
          {
            ...newsFixture('a', symbol),
            companyName: companies.find((c) => c.symbol === symbol)
              ?.companyName,
          },
        ],
        null,
        symbol,
      ),
    })
  })
  await page.route('**/api/v1/disclosures?**', (r) => {
    const symbol = new URL(r.request().url()).searchParams.get('symbol')!
    return r.fulfill({
      json: documentPage(
        [
          {
            ...disclosureFixture(),
            symbol,
            companyName: companies.find((c) => c.symbol === symbol)
              ?.companyName,
          },
        ],
        null,
        symbol,
      ),
    })
  })
})
test('partial company names require selection and work in the disclosure tab', async ({
  page,
}) => {
  await page.goto('/news?symbol=005930&type=disclosures')
  const input = page.getByRole('searchbox', {
    name: '회사명 또는 종목 코드',
    exact: true,
  })
  await input.fill('삼성')
  await input.press('Enter')
  await expect(
    page.getByRole('button', { name: '삼성생명 032830 선택', exact: true }),
  ).toBeVisible({ timeout: 3000 })
  await expect(page).toHaveURL(/symbol=005930/)
  await expect(input).toBeFocused()
  await input.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const choice = page.getByRole('button', {
    name: '삼성생명 032830 선택',
    exact: true,
  })
  await expect(choice).toBeFocused()
  await choice.press('Enter')
  await expect(page).toHaveURL(/symbol=032830&type=disclosures/)
  await expect(page.locator('.document-feed h2')).toHaveText('삼성생명 공시')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('삼성생명')
})
test('Enter resolves a unique spaced name or a numeric code and keeps query state', async ({
  page,
}) => {
  await page.goto('/news')
  const input = page.getByRole('searchbox', {
    name: '회사명 또는 종목 코드',
    exact: true,
  })
  await input.fill(' sk 하이닉스 ')
  await input.press('Enter')
  await expect(page).toHaveURL(/symbol=000660/)
  await expect(input).toHaveValue('SK하이닉스')
  await expect(input).toBeFocused()
  await input.fill('LG에너지솔루션')
  await input.press('Enter')
  await expect(page).toHaveURL(/symbol=373220/)
  await expect(input).toHaveValue('LG에너지솔루션')
  await input.fill('035420')
  await input.press('Enter')
  await expect(page).toHaveURL(/symbol=035420/)
  await expect(page.locator('.document-feed h2')).toHaveText('NAVER 뉴스')
})
test('zero matches and lookup failures never select a different company', async ({
  page,
}) => {
  await page.goto('/news')
  const input = page.getByRole('searchbox', {
    name: '회사명 또는 종목 코드',
    exact: true,
  })
  await input.fill('없는회사')
  await input.press('Enter')
  await expect(page.locator('.company-search-status')).toContainText('없어요')
  await expect(page).not.toHaveURL(/symbol=000660/)
  await page.route('**/api/v1/companies?**', (r) =>
    r.fulfill({
      status: 503,
      json: { code: 'DOCUMENTS_UNAVAILABLE', detail: 'private-marker' },
    }),
  )
  await input.fill('네이버')
  await input.press('Enter')
  await expect(page.locator('.company-search-status')).toContainText(
    '검색하지 못했어요',
  )
  await expect(page.locator('main')).not.toContainText('private-marker')
  await expect(page.locator('.document-feed h2')).toHaveText('삼성전자 뉴스')
})
test('IME composition does not submit or search until composition completes', async ({
  page,
}) => {
  let calls = 0
  page.on('request', (r) => {
    if (r.url().includes('/api/v1/companies?')) calls++
  })
  await page.goto('/news')
  const input = page.getByRole('searchbox', {
    name: '회사명 또는 종목 코드',
    exact: true,
  })
  await input.fill('')
  await input.dispatchEvent('compositionstart')
  await input.fill('삼성')
  await input.press('Enter')
  await page.waitForTimeout(400)
  expect(calls).toBe(0)
  await input.dispatchEvent('compositionend', { data: '삼성' })
  await expect(
    page.getByRole('button', { name: '삼성전자 005930 선택', exact: true }),
  ).toBeVisible()
  expect(calls).toBe(1)
})
for (const mode of ['large', 'voice'])
  for (const theme of ['default', 'light', 'dark']) {
    test(`company choices are accessible in ${mode}/${theme} with enlarged text`, async ({
      page,
    }) => {
      await page.addInitScript(
        ({ mode, theme }) =>
          localStorage.setItem(
            'imhear.preferences.v1',
            JSON.stringify({
              mode,
              theme,
              fontScale: 2,
              screenReader: true,
              voiceHelpSeen: true,
            }),
          ),
        { mode, theme },
      )
      await page.setViewportSize({ width: 320, height: 844 })
      await page.goto('/news')
      await page
        .getByRole('searchbox', { name: '회사명 또는 종목 코드', exact: true })
        .fill('삼성')
      await expect(
        page.getByRole('button', { name: '삼성생명 032830 선택', exact: true }),
      ).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      expect(
        (await new AxeBuilder({ page }).include('main').analyze()).violations,
      ).toEqual([])
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true)
    })
  }
test('a late submitted result cannot choose a company after the query changes', async ({
  page,
}) => {
  const release: Array<() => void> = []
  await page.route('**/api/v1/companies?**', async (r) => {
    const query = new URL(r.request().url()).searchParams.get('query')!
    if (query !== '삼성전자') return r.fallback()
    await new Promise<void>((resolve) => release.push(resolve))
    await r
      .fulfill({ json: { query, items: [companies[0]], hasMore: false } })
      .catch(() => {})
  })
  await page.goto('/news?symbol=032830&type=news')
  const input = page.getByRole('searchbox', {
    name: '회사명 또는 종목 코드',
    exact: true,
  })
  await input.fill('삼성전자')
  await input.press('Enter')
  await expect.poll(() => release.length).toBeGreaterThan(0)
  await input.fill('SK 하이닉스')
  await expect(
    page.getByRole('button', { name: 'SK하이닉스 000660 선택', exact: true }),
  ).toBeVisible()
  release.forEach((resolve) => resolve())
  await expect(page).toHaveURL(/symbol=032830/)
  await page
    .getByRole('button', { name: 'SK하이닉스 000660 선택', exact: true })
    .click()
  await expect(page).toHaveURL(/symbol=000660/)
})

for (const leave of ['focus', 'tab']) {
  test(`a submitted lookup cannot take over after leaving its ${leave} context`, async ({
    page,
  }) => {
    let release: (() => void) | undefined
    let completed: (() => void) | undefined
    const settled = new Promise<void>((resolve) => {
      completed = resolve
    })
    await page.route('**/api/v1/companies?**', async (r) => {
      const query = new URL(r.request().url()).searchParams.get('query')!
      await new Promise<void>((resolve) => {
        release = resolve
      })
      await r
        .fulfill({ json: { query, items: [companies[0]], hasMore: false } })
        .catch(() => {})
      completed?.()
    })
    await page.goto('/news?symbol=032830&type=news')
    const input = page.getByRole('searchbox', {
      name: '회사명 또는 종목 코드',
      exact: true,
    })
    const search = page.getByRole('button', { name: '검색', exact: true })
    const disclosure = page.getByRole('button', { name: '공시', exact: true })
    await input.fill('삼성전자')
    await input.press('Enter')
    await expect.poll(() => !!release).toBe(true)
    if (leave === 'focus') {
      await input.press('Tab')
      await expect(search).toBeFocused()
    } else {
      await disclosure.click()
      await expect(page).toHaveURL(/type=disclosures/)
    }
    release?.()
    await settled
    await page.waitForTimeout(300)
    await expect(page).toHaveURL(/symbol=032830/)
    await expect(leave === 'focus' ? search : disclosure).toBeFocused()
  })
}
