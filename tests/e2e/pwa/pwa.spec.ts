import { test, expect, chromium, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function start(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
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
}

test('production shell and lazy pages open offline with valid icons', async ({
  page,
  context,
  request,
}, testInfo) => {
  await start(page)
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({
    id: '/',
    scope: '/',
    start_url: '/',
    display: 'standalone',
    theme_color: '#1D4ED8',
  })
  for (const icon of manifest.icons as { src: string; sizes: string }[]) {
    const data = await (await request.get(icon.src)).body()
    const size = Number(icon.sizes.split('x')[0])
    expect(data.readUInt32BE(16)).toBe(size)
    expect(data.readUInt32BE(20)).toBe(size)
  }
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByText('인터넷 연결이 끊겼어요', { exact: true }),
  ).toBeVisible()
  await page.goto('/profile')
  await expect(
    page.getByRole('heading', { name: '내 프로필', exact: true }),
  ).toBeVisible()
  await page.goto('/')
  for (const image of await page.locator('.landing-mode-card img').all()) {
    await expect
      .poll(() =>
        image.evaluate((node) => (node as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0)
  }
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(accessibility.violations).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('pwa-offline.png') })
})

test('agent voice query keeps the offline shell on reload and direct navigation', async ({
  page,
  context,
}) => {
  await start(page)
  await page.goto('/agent?voice=1')
  await expect(
    page.getByRole('heading', { name: '투자 에이전트', exact: true }),
  ).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: '투자 에이전트', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('인터넷 연결이 끊겼어요', { exact: true }),
  ).toBeVisible()
  const direct = await context.newPage()
  await direct.goto('/agent?voice=1')
  await expect(
    direct.getByRole('heading', { name: '투자 에이전트', exact: true }),
  ).toBeVisible()
  await expect(
    direct.getByText('인터넷 연결이 끊겼어요', { exact: true }),
  ).toBeVisible()
  await direct.close()
})

test('offline fallback excludes private paths and unapproved query combinations', async ({
  page,
  context,
}) => {
  await start(page)
  await context.setOffline(true)
  for (const path of [
    '/agent?voice=1&token=PWA_TEST_PRIVATE',
    '/agent?token=PWA_TEST_PRIVATE&voice=1',
    '/agent?voice=1&code=PWA_TEST_PRIVATE',
    '/agent?voice=1&unknown=1',
    '/agent?voice=1&voice=1',
    '/agent?voice=0',
    '/agent?%76oice=1',
    '/profile?voice=1',
    '/auth/confirm#token=PWA_TEST_PRIVATE',
    '/reset-password?token=PWA_TEST_PRIVATE',
    '/api/v1/account?voice=1',
    '/oauth2/authorization/legacy?voice=1',
    '/login/oauth2/code/legacy?code=PWA_TEST_PRIVATE',
    '/webauthn/register?voice=1',
  ]) {
    const denied = await context.newPage()
    try {
      await expect(denied.goto(path), path).rejects.toThrow()
    } finally {
      await denied.close()
    }
  }
})

test('browser installation requirements pass outside incognito mode', async ({
  browserName,
}, testInfo) => {
  expect(browserName).toBe('chromium')
  const context = await chromium.launchPersistentContext(
    testInfo.outputPath('profile'),
    {
      headless: true,
      channel: process.platform === 'win32' ? 'msedge' : undefined,
      baseURL: 'http://127.0.0.1:4173',
      viewport: { width: 390, height: 844 },
    },
  )
  try {
    const page = context.pages()[0]!
    await start(page)
    const cdp = await context.newCDPSession(page)
    expect(
      (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,
    ).toEqual([])
  } finally {
    await context.close()
  }
})
test('private GETs, token URLs and failed writes are never cached or replayed', async ({
  page,
  context,
}) => {
  await start(page)
  await page.evaluate(async () => {
    for (const path of [
      '/api/v1/account',
      '/api/v1/quotes/005930',
      '/api/v1/auth/session',
      '/oauth2/authorization/legacy',
      '/webauthn/register',
    ])
      await fetch(path)
  })
  await context.setOffline(true)
  const results = await page.evaluate(async () => {
    const urls = [
      '/api/v1/account',
      '/api/v1/quotes/005930',
      '/api/v1/auth/session',
      '/oauth2/authorization/legacy',
      '/webauthn/register',
      '/auth/confirm#token=PWA_TEST_PRIVATE',
      '/reset-password?token=PWA_TEST_PRIVATE',
    ]
    const reads = await Promise.all(
      urls.map(async (path) => {
        try {
          await fetch(path)
          return true
        } catch {
          return false
        }
      }),
    )
    try {
      await fetch('/api/v1/orders', { method: 'POST', body: 'test' })
    } catch {
      /* expected offline failure */
    }
    const entries = []
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        entries.push(request.url)
    return { reads, entries }
  })
  expect(results.reads.every((s) => !s)).toBe(true)
  const privatePage = await context.newPage()
  await expect(
    privatePage.goto('/reset-password?token=PWA_TEST_PRIVATE'),
  ).rejects.toThrow()
  await privatePage.close()
  expect(results.entries.length).toBeGreaterThan(10)
  expect(
    results.entries.every(
      (s) => !/\/api\/|\/oauth2\/|\/webauthn\/|token=/.test(s),
    ),
  ).toBe(true)
  await context.setOffline(false)
  await expect(
    page.getByText('인터넷 연결이 끊겼어요', { exact: true }),
  ).toHaveCount(0)
  await expect
    .poll(
      async () => await (await page.request.get('/__pwa-test__/writes')).text(),
    )
    .toBe('0')
})

test('new worker waits for explicit update without losing current input', async ({
  page,
}) => {
  await start(page)
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill('draft@example.test')
  await page.request.post('/__pwa-test__/upgrade')
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration())?.update()
  })
  await expect(
    page.getByText('새 버전이 준비됐어요', { exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('이메일', { exact: true })).toHaveValue(
    'draft@example.test',
  )
  const loaded = page.waitForEvent('load')
  await page.getByRole('button', { name: '업데이트 적용', exact: true }).click()
  await loaded
  await expect(
    page.getByText('새 버전이 준비됐어요', { exact: true }),
  ).toHaveCount(0)
})
