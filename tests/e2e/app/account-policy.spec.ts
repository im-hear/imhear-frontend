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

test('signed-out account never renders invented balances or holdings', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { headerName: 'X-CSRF-TOKEN', token: 'test-csrf' } }),
  )
  await page.route('**/api/v1/auth/refresh', (r) =>
    r.fulfill({ status: 401, json: { code: 'REFRESH_TOKEN_INVALID' } }),
  )
  for (const path of ['/home', '/assets']) {
    await page.goto(path)
    await expect(page.locator('#account-connection-title')).toBeVisible()
    await expect(page.locator('main')).not.toContainText('927,700')
    await expect(page.locator('main')).not.toContainText('1,000,000')
    await expect(page.locator('main')).toContainText(
      '로그인하면 연결된 모의계좌를 확인할 수 있어요.',
    )
    await expect(page.locator('.account-card')).toContainText('키움 모의계좌')
    await expect(
      page
        .locator('.account-card')
        .getByRole('link', { name: '로그인하기', exact: true }),
    ).toHaveAttribute('href', '/login')
    await expect(page.locator('main')).not.toContainText('KIS 모의계좌')
  }
})
const account = {
  accountId: '20000000-0000-4000-8000-000000000001',
  environment: 'paper',
  source: 'kiwoom-rest',
  currency: 'KRW',
}
const snapshot = { account, fetchedAt: '2026-12-18T08:32:01.123456789Z' }
const session = {
  tokenType: 'Bearer',
  accessToken: 'fixture.payload.signature',
  expiresAt: '2099-01-01T00:00:00Z',
  member: {
    id: '10000000-0000-4000-8000-000000000001',
    email: 'demo@example.test',
    displayName: '회원',
    investmentProfileConsent: false,
  },
}
test.describe('member portfolio', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/auth/csrf', (r) =>
      r.fulfill({ json: { headerName: 'X-CSRF-TOKEN', token: 'test-csrf' } }),
    )
    await page.route('**/api/v1/auth/refresh', (r) =>
      r.fulfill({ json: session }),
    )
  })
  test('account progress respects motion preferences and stops on failure', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    let release!: () => void
    const hold = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/api/v1/accounts', async (route) => {
      await hold
      await route.fulfill({ status: 503, json: {} })
    })
    await page.goto('/assets')
    const placeholder = page.locator('.account-loading')
    const animation = () =>
      page
        .locator('.app-header')
        .evaluate((el) => getComputedStyle(el, '::after').animationName)
    try {
      await expect(placeholder).toBeVisible()
      await expect.poll(animation).toBe('request-progress')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect.poll(animation).toBe('none')
    } finally {
      release()
    }
    await expect(placeholder).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect.poll(animation).toBe('none')
  })
  test('home loads balance only, assets distinguishes failed, empty and populated holdings', async ({
    page,
  }) => {
    let calls = 0
    await page.route('**/api/v1/accounts', (r) =>
      r.fulfill({ json: [account] }),
    )
    await page.route('**/accounts/*/balance', (r) =>
      r.fulfill({
        json: {
          ...snapshot,
          balance: {
            cashBalance: '11000',
            totalEvaluation: '99000000000000001.25',
          },
        },
      }),
    )
    await page.route('**/accounts/*/holdings', (r) => {
      calls++
      if (calls === 1)
        return r.fulfill({
          status: 503,
          json: { code: 'PAPER_ACCOUNT_PROVIDER_UNAVAILABLE' },
        })
      return r.fulfill({
        json: {
          ...snapshot,
          holdings:
            calls === 2
              ? []
              : [
                  {
                    symbol: '000001',
                    name: '예시전자',
                    quantity: '12',
                    orderableQuantity: '9',
                    averagePurchasePrice: '105',
                    currentPrice: '100',
                    evaluationAmount: '1200',
                    profitLoss: '-60',
                    profitLossRate: '-4.76',
                  },
                ],
        },
      })
    })
    await page.goto('/home')
    await expect(page.locator('.account-card')).toContainText(
      '99,000,000,000,000,001.25원',
    )
    expect(calls).toBe(0)
    await page.getByRole('link', { name: '포트폴리오 보기' }).click()
    await expect(page).toHaveURL(/\/assets$/)
    await expect(page.getByText(/조회에 실패했어요/)).toBeVisible()
    await expect(page.getByText('보유한 종목이 없어요')).toHaveCount(0)
    await expect(page.locator('.account-card')).toContainText('11,000원')
    await page.locator('.account-card button').click()
    await expect(page.getByText('보유한 종목이 없어요')).toBeVisible()
    await page.locator('.account-card button').click()
    await expect(page.getByRole('heading', { name: /예시전자/ })).toBeVisible()
    await expect(page.getByText('-4.76%')).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  })
  test('passkey enrollment and account assignment have different next steps', async ({
    page,
  }) => {
    let enrolled = false
    await page.route('**/api/v1/accounts', (r) =>
      r.fulfill(
        enrolled
          ? { json: [] }
          : { status: 403, json: { code: 'PASSKEY_REQUIRED' } },
      ),
    )
    await page.goto('/assets')
    await expect(
      page.getByRole('link', { name: '간편인증 설정' }),
    ).toHaveAttribute('href', '/security')
    enrolled = true
    await page.reload()
    await expect(page.getByText(/연결된 모의계좌가 없어요/)).toBeVisible()
    await expect(page.locator('.summary')).toHaveCount(0)
  })
})
