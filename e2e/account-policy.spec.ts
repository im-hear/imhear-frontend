import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false }),
    )
  })
})

test('email verification does not issue funds or grant shared account access', async ({
  page,
}) => {
  const sent: unknown[] = []
  await page.route('**/api/v1/auth/passkeys/flow', (route) =>
    route.fulfill({ status: 400, json: { code: 'PASSKEY_FLOW_EXPIRED' } }),
  )
  await page.route('**/api/v1/auth/csrf', (route) =>
    route.fulfill({ json: { headerName: 'X-CSRF-TOKEN', token: 'test-csrf' } }),
  )
  await page.route('**/api/v1/auth/passkeys/email', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ status: 202, body: '' })
  })
  await page.goto('/signup')
  await expect(
    page.getByRole('group', { name: '시작할 모의투자 자금' }),
  ).toHaveCount(0)
  await expect(page.locator('input[type="password"]')).toHaveCount(0)
  await page.getByLabel('이메일', { exact: true }).fill('demo@example.test')
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  expect(sent).toEqual([{ email: 'demo@example.test', purpose: 'SIGNUP' }])
  await expect(page).toHaveURL(/\/signup$/)
})

test('unconnected account never renders invented balances or holdings', async ({
  page,
}) => {
  for (const path of ['/home', '/assets']) {
    await page.goto(path)
    await expect(page.locator('#account-connection-title')).toBeVisible()
    await expect(page.locator('main')).not.toContainText('927,700')
    await expect(page.locator('main')).not.toContainText('1,000,000')
    await expect(page.locator('main')).toContainText(
      '계좌 이용 전 간편인증을 등록해 주세요.',
    )
    await expect(page.locator('.account-card')).toContainText(
      '키움 공유 모의계좌',
    )
    await expect(
      page.getByRole('link', { name: '간편인증 설정', exact: true }),
    ).toHaveAttribute('href', '/security')
    await expect(page.locator('main')).not.toContainText('KIS 모의계좌')
  }
})
