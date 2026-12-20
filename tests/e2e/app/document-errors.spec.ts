import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { documentPage, newsFixture } from '../../fixtures/news/documents'

for (const mode of ['large', 'voice']) {
  test.describe('document error recovery: ' + mode, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(
        (mode) =>
          localStorage.setItem(
            'imhear.preferences.v1',
            JSON.stringify({
              mode,
              theme: 'default',
              screenReader: true,
              voiceHelpSeen: true,
            }),
          ),
        mode,
      )
    })

    test('shows safe persistent failures and retries only after user action', async ({
      page,
    }) => {
      let count = 0
      await page.route('**/api/v1/news?**', (route) => {
        count++
        if (count === 1)
          return route.fulfill({
            status: 500,
            json: {
              status: 500,
              code: 'INTERNAL_ERROR',
              retryable: false,
              detail: 'private-sql-token',
            },
          })
        if (count === 2)
          return route.fulfill({
            json: documentPage([
              {
                ...newsFixture(),
                originalUrl: 'https://example.com:abc/private-token',
              },
            ]),
          })
        return route.fulfill({ json: documentPage([newsFixture()]) })
      })
      await page.goto('/news?symbol=005930&type=news')
      const status = page.locator('.document-feed [role="status"]')
      await expect(status).toContainText('서비스에 문제가')
      await expect(page.getByText('수집된 뉴스가 없어요.')).toHaveCount(0)
      await expect(page.locator('body')).not.toContainText('private-sql-token')
      expect(count).toBe(1)
      expect(
        (await new AxeBuilder({ page }).include('main').analyze()).violations,
      ).toEqual([])
      const action = page.locator('.document-actions button')
      await action.focus()
      await page.keyboard.press('Enter')
      await expect(status).toContainText('자료를 표시')
      await expect(page.locator('.document-original')).toHaveCount(0)
      await expect(page.locator('body')).not.toContainText('private-token')
      await expect(action).toBeFocused()
      expect(count).toBe(2)
      await page.keyboard.press('Enter')
      await expect(page.locator('.document-list > li')).toHaveCount(1)
      await expect(action).toBeFocused()
      expect(count).toBe(3)
    })

    test('invalid pagination restarts from page one and keeps focus and current rows', async ({
      page,
    }) => {
      const cursors: (string | null)[] = []
      await page.route('**/api/v1/news?**', (route) => {
        const cursor = new URL(route.request().url()).searchParams.get('cursor')
        cursors.push(cursor)
        if (cursor)
          return route.fulfill({
            status: 400,
            json: {
              status: 400,
              code: 'INVALID_DOCUMENT_QUERY',
              retryable: false,
            },
          })
        return route.fulfill({
          json:
            cursors.length === 1
              ? documentPage([newsFixture()], 'one')
              : documentPage([newsFixture('b')]),
        })
      })
      await page.goto('/news?symbol=005930&type=news')
      const action = page.locator('.document-actions button')
      await expect(action).toHaveText('더 보기')
      await action.focus()
      await page.keyboard.press('Enter')
      await expect(action).toHaveText('처음부터 불러오기')
      await expect(action).toBeFocused()
      await expect(page.locator('.document-list > li')).toHaveCount(1)
      expect(cursors).toEqual([null, 'one'])
      await page.keyboard.press('Enter')
      await expect(page.locator('.document-original')).toHaveAttribute(
        'href',
        'https://example.test/news/b',
      )
      await expect(page.locator('.document-list > li')).toHaveCount(1)
      await expect(action).toBeFocused()
      expect(cursors).toEqual([null, 'one', null])
    })

    test('company search failure keeps the entered name and keyboard focus', async ({
      page,
    }) => {
      await page.route('**/api/v1/news?**', (route) =>
        route.fulfill({ json: documentPage([]) }),
      )
      await page.route('**/api/v1/companies?**', (route) =>
        route.fulfill({
          status: 500,
          json: {
            status: 500,
            code: 'INTERNAL_ERROR',
            retryable: false,
            detail: 'private-company-sql',
          },
        }),
      )
      await page.goto('/news')
      const query = page.getByRole('searchbox', {
        name: '회사명 또는 종목 코드',
        exact: true,
      })
      await query.fill('삼성')
      await query.press('Enter')
      await expect(page.locator('.company-search-status')).toContainText(
        '서비스에 문제가',
      )
      await expect(query).toHaveValue('삼성')
      await expect(query).toBeFocused()
      await expect(page.locator('.company-choice-list')).toHaveCount(0)
      await expect(page.locator('body')).not.toContainText(
        'private-company-sql',
      )
      await page.setViewportSize({ width: 320, height: 844 })
      await page.evaluate(() =>
        document.documentElement.style.setProperty('--font-scale', '2'),
      )
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true)
    })
  })
}
