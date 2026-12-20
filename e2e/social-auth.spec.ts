import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('Google logo renders its brand colors instead of a black fallback', async ({
  page,
}) => {
  for (const route of ['/login']) {
    await page.goto(route)
    const logo = page
      .getByRole('button', { name: 'Google로 계속하기' })
      .locator('img')
    const renderedLogo = await logo.screenshot()
    const colors = await page.evaluate(
      async (dataUrl) => {
        const node = new Image()
        node.src = dataUrl
        await node.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 96
        const context = canvas.getContext('2d')!
        context.drawImage(node, 0, 0, 96, 96)
        const pixels = context.getImageData(0, 0, 96, 96).data
        const counts = { red: 0, green: 0, blue: 0, yellow: 0 }
        for (let i = 0; i < pixels.length; i += 4) {
          const [r, g, b, a] = pixels.slice(i, i + 4)
          if (a < 180) continue
          if (r > 140 && r > g * 1.4 && r > b * 1.4) counts.red++
          if (g > 90 && g > r * 1.3 && g > b * 1.1) counts.green++
          if (b > 130 && b > r * 1.2 && b > g * 1.1) counts.blue++
          if (r > 170 && g > 130 && b < 100) counts.yellow++
        }
        return counts
      },
      `data:image/png;base64,${renderedLogo.toString('base64')}`,
    )
    for (const count of Object.values(colors)) expect(count).toBeGreaterThan(8)
  }
})

test('social sign-in stays on login while ordinary signup stays focused', async ({
  page,
}) => {
  const externalRequests: string[] = []
  page.on('request', (request) => {
    if (
      /accounts\.google|kauth\.kakao|oauth2\/authorization/.test(request.url())
    ) {
      externalRequests.push(request.url())
    }
  })
  for (const path of ['/login']) {
    await page.goto(path)
    await page
      .getByRole('button', { name: '카카오 로그인', exact: true })
      .click()
    await expect(page.locator('.auth-page').getByRole('alert')).toContainText(
      '카카오 로그인 연결을 준비하고 있어요',
    )
    await page
      .getByRole('button', { name: 'Google로 계속하기', exact: true })
      .click()
    await expect(page.locator('.auth-page').getByRole('alert')).toContainText(
      'Google 로그인 연결을 준비하고 있어요',
    )
    await expect(
      page.getByRole('link', { name: '이메일로 회원가입' }),
    ).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
  }
  await page.goto('/signup')
  await expect(page.getByRole('button', { name: /카카오|Google/ })).toHaveCount(
    0,
  )
  expect(externalRequests).toEqual([])
})

test('declining profile consent never asks for financial survey answers', async ({
  page,
}) => {
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.method() !== 'GET') writes.push(request.url())
  })
  await page.route('**/api/v1/auth/passkeys/flow', (route) =>
    route.fulfill({
      json: {
        purpose: 'SIGNUP',
        verificationId: 'A'.repeat(43),
        email: 'profile@example.test',
      },
    }),
  )
  await page.goto('/signup')
  const consent = page.getByLabel(/투자성향 정보 제공에 동의/)
  await expect(consent).not.toBeChecked()
  await expect(
    page.getByRole('textbox', { name: /자산|소득|손실|투자 기간/ }),
  ).toHaveCount(0)
  await consent.check()
  await expect(
    page.getByRole('textbox', { name: /자산|소득|손실|투자 기간/ }),
  ).toHaveCount(0)
  await page.reload()
  await expect(consent).not.toBeChecked()
  expect(writes).toEqual([])
})

test('auth UI reflows and remains accessible across themes and text enlargement', async ({
  page,
}) => {
  await page.goto('/signup')
  await page.setViewportSize({ width: 320, height: 844 })
  for (const theme of ['default', 'light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
      document.documentElement.style.setProperty('--font-scale', '2')
    }, theme)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(results.violations).toEqual([])
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBe(true)
    const box = await page
      .getByRole('button', { name: '이메일 확인하기', exact: true })
      .boundingBox()
    expect(box?.height).toBeGreaterThanOrEqual(48)
  }
})
