import { test, expect } from '@playwright/test'
test('approved document query keeps only the offline app shell', async ({
  page,
  context,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({
        mode: 'large',
        voiceHelpSeen: true,
        screenReader: true,
      }),
    ),
  )
  await page.goto('/settings')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => resolve(),
          { once: true },
        ),
      )
  })
  await page.goto('/news?symbol=005930&type=disclosures')
  await expect(
    page.getByRole('heading', { name: '뉴스·공시', exact: true }),
  ).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: '뉴스·공시', exact: true }),
  ).toBeVisible()
  await expect(page.locator('.document-feed [role="status"]')).toContainText(
    '오프라인',
  )
  expect(
    await page.evaluate(async () => {
      const keys = await caches.keys()
      const urls = (
        await Promise.all(
          keys.map(async (key) =>
            (await (await caches.open(key)).keys()).map((r) => r.url),
          ),
        )
      ).flat()
      return urls.filter((url) => new URL(url).pathname.startsWith('/api/'))
    }),
  ).toEqual([])
  for (const path of [
    '/news?symbol=005930&type=news&token=PRIVATE_TEST',
    '/news?symbol=005930&type=unknown',
    '/news?symbol=005930&symbol=000660&type=news',
  ]) {
    const denied = await context.newPage()
    try {
      await expect(denied.goto(path)).rejects.toThrow()
    } finally {
      await denied.close()
    }
  }
})
