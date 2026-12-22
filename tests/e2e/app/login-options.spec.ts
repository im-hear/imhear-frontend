import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('login starts with passkeys and keeps email signup and recovery available', async ({
  page,
}) => {
  await page.goto('/login')
  const portal = page.locator('.auth-portal')
  const passkey = portal.getByRole('button', {
    name: '패스키로 로그인',
    exact: true,
  })
  await expect(passkey).toBeVisible()
  await expect(passkey.locator('.three-d--passkey')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  await expect(passkey).toHaveAccessibleDescription(/지문/)
  await expect(portal.getByRole('button').first()).toHaveAccessibleName(
    '패스키로 로그인',
  )
  await passkey.focus()
  await page.keyboard.press('Tab')
  await expect(portal.getByLabel('이메일', { exact: true })).toBeFocused()
  await expect(
    portal.getByRole('link', { name: '비밀번호 찾기' }),
  ).toHaveAttribute('href', '/recover')
  await expect(
    portal.getByRole('link', { name: '복구 코드로 패스키 재설정' }),
  ).toHaveAttribute('href', '/recover/passkey')
  await expect(
    portal.locator('a[href="/recover/passkey"] .three-d--passkey'),
  ).toBeVisible()
  await expect(
    portal.getByRole('button', { name: '로그인', exact: true }),
  ).toBeEnabled()
  await expect(
    portal.getByRole('button', { name: /카카오|Google|구글/ }),
  ).toHaveCount(0)
  await portal.getByRole('link', { name: '이메일로 회원가입' }).click()
  await expect(page).toHaveURL(/\/signup$/)
  await expect(
    page.getByRole('button', { name: /카카오|Google|구글/ }),
  ).toHaveCount(0)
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

for (const [path, button] of [
  ['/signup', '이메일 확인하기'],
  ['/login', '패스키로 로그인'],
] as const) {
  test(`${path} reflows and remains accessible across themes and text enlargement`, async ({
    page,
  }) => {
    await page.goto(path)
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
        .getByRole('button', { name: button, exact: true })
        .boundingBox()
      expect(box?.height).toBeGreaterThanOrEqual(48)
    }
  })
}
