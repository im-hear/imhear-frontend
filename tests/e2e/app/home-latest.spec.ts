import { expect, test } from './fixtures'
import {
  disclosureFixture,
  documentPage,
  newsFixture,
} from '../../fixtures/news/documents'

test('latest combines available companies, deduplicates originals and restores the selected company', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, screenReader: true }),
    )
    localStorage.setItem(
      'imhear.watchlist.v1',
      JSON.stringify(['005930', '000660', '035420']),
    )
  })
  await page.route(/\/api\/v1\/(news|disclosures)\?/, (route) => {
    const url = new URL(route.request().url())
    const symbol = url.searchParams.get('symbol')!
    if (symbol === '035420')
      return route.fulfill({
        status: 503,
        json: { code: 'DOCUMENTS_UNAVAILABLE' },
      })
    const samsung = symbol === '005930'
    const companyName = samsung ? '삼성전자' : 'SK하이닉스'
    const news = (samsung ? [13, 12, 10] : [14, 13, 11]).map((day) => ({
      ...newsFixture((day - 1).toString(16), symbol),
      companyName,
      title:
        day === 13
          ? '삼성전자 SK하이닉스 공동 발표'
          : companyName + ' 기사 ' + day,
      publishedAt: '2026-12-' + day + 'T01:00:00Z',
    }))
    const disclosures = (samsung ? [13, 10] : [14, 11]).map((day) => {
      const receiptNo = '202612' + day + '000001'
      return {
        ...disclosureFixture(),
        symbol,
        companyName,
        receiptNo,
        id: 'dart:' + receiptNo,
        title: companyName + ' 보고서 ' + day,
        publishedDate: '2026-12-' + day,
        originalUrl:
          'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' + receiptNo,
      }
    })
    return route.fulfill({
      json: documentPage(
        url.pathname.endsWith('/news') ? news : disclosures,
        null,
        symbol,
      ),
    })
  })
  await page.goto('/home')
  const panel = page.locator('.news-panel')
  await expect(panel.getByText('다른 기업 검색')).toHaveCount(0)
  const tabs = panel.getByRole('group', { name: '소식 볼 종목' })
  const samsung = tabs.getByRole('button', { name: '삼성전자' })
  await expect(samsung).toHaveAttribute('aria-pressed', 'true')
  await tabs.getByRole('button', { name: '최신' }).click()
  const headlines = panel.locator('li .headline')
  await expect(headlines).toHaveCount(6)
  await expect(headlines).toContainText([
    'SK하이닉스 기사 14',
    '공동 발표',
    '삼성전자 기사 12',
    'SK하이닉스 보고서 14',
    '삼성전자 보고서 13',
    'SK하이닉스 보고서 11',
  ])
  await expect(panel.getByText(/일부 종목의 소식/)).toHaveCount(2)
  await panel.getByRole('button', { name: '뉴스 더 보기' }).click()
  await expect(headlines).toHaveCount(8)
  await expect(panel.getByText(/공동 발표/)).toHaveCount(1)
  await samsung.click()
  await expect(headlines).toHaveCount(5)
  await expect(headlines.first()).toContainText('공동 발표')
})
