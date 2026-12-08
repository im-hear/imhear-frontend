import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false }),
    )
  })
})

test('signup does not issue personal funds or grant shared account access', async ({
  page,
}) => {
  await page.goto('/signup')
  await expect(
    page.getByRole('group', { name: '시작할 모의투자 자금' }),
  ).toHaveCount(0)
  await expect(
    page.getByText('가입만으로 공유 계좌의 조회·주문 권한이 생기지 않아요.'),
  ).toBeVisible()
  await page.getByLabel('이메일', { exact: true }).fill('demo@example.test')
  await page.getByLabel('비밀번호', { exact: true }).fill('PrivatePassword!')
  await page
    .getByLabel('비밀번호 확인', { exact: true })
    .fill('PrivatePassword!')
  await page
    .getByRole('button', { name: '이메일로 가입하기', exact: true })
    .click()
  await expect(page.locator('.auth-status')).toContainText(
    '입력 내용은 전송되지 않았어요',
  )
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
      '계좌를 연결하면 잔액과 보유 종목을 확인할 수 있어요.',
    )
    await expect(page.locator('.account-card')).toContainText(
      '키움 공유 모의계좌',
    )
    await expect(page.locator('main')).not.toContainText('KIS 모의계좌')
  }
})
