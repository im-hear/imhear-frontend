import { expect, test } from '@playwright/test'
const member = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'previous@example.com',
  displayName: '이전 회원',
  investmentProfileConsent: false,
}
const tokens = {
  tokenType: 'Bearer',
  accessToken: 'fixture.payload.signature',
  expiresAt: '2099-01-01T00:00:00Z',
  member,
}
test.beforeEach(async ({ page }) => {
  // The session uses a synthetic access token, including for the header inbox.
  await page.route('**/api/v1/notifications', (route) => {
    expect(route.request().method()).toBe('GET')
    expect(route.request().headers().authorization).toBe(
      'Bearer ' + tokens.accessToken,
    )
    return route.fulfill({
      json: {
        items: [],
        rules: [],
        unreadCount: 0,
        watched: [],
        tradeAlerts: false,
        newsAlerts: false,
        disclosureAlerts: false,
      },
    })
  })
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { token: 'csrf-fixture', headerName: 'X-CSRF-TOKEN' } }),
  )
})
test('a late member response after token refresh cannot repopulate a logged-out profile', async ({
  page,
}) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let reads = 0
  await page.route('**/api/v1/auth/refresh', (r) => r.fulfill({ json: tokens }))
  await page.route('**/api/v1/members/me', async (r) => {
    reads++
    if (reads === 1)
      return r.fulfill({ status: 401, json: { code: 'ACCESS_TOKEN_INVALID' } })
    await gate
    return r.fulfill({ json: member })
  })
  await page.route('**/api/v1/auth/logout', (r) => r.fulfill({ status: 204 }))
  try {
    await page.goto('/profile')
    await expect.poll(() => reads).toBe(2)
    await page.getByRole('button', { name: '로그아웃', exact: true }).click()
    await expect(
      page.getByRole('link', { name: '로그인하기', exact: true }),
    ).toBeVisible()
    release()
    await expect(page.locator('main')).not.toContainText(member.email)
    await expect(page.locator('main')).not.toContainText(member.displayName)
    await expect(
      page.getByRole('button', { name: '로그아웃', exact: true }),
    ).toHaveCount(0)
  } finally {
    release()
  }
})
test('confirmed refresh expiration clears the rendered member and shows login', async ({
  page,
}) => {
  let refreshes = 0
  await page.route('**/api/v1/auth/refresh', (r) =>
    ++refreshes === 1
      ? r.fulfill({ json: tokens })
      : r.fulfill({ status: 401, json: { code: 'REFRESH_TOKEN_INVALID' } }),
  )
  await page.route('**/api/v1/members/me', (r) =>
    r.fulfill({ status: 401, json: { code: 'ACCESS_TOKEN_INVALID' } }),
  )
  await page.goto('/profile')
  await expect(page.getByRole('alert')).toContainText('로그인 시간이 끝났어요')
  await expect(
    page.getByRole('link', { name: '로그인하기', exact: true }),
  ).toBeVisible()
  await expect(page.locator('main')).not.toContainText(member.email)
})
test('logout failure keeps personal data hidden and offers an explicit server retry', async ({
  page,
}) => {
  let writes = 0
  await page.route('**/api/v1/auth/refresh', (r) => r.fulfill({ json: tokens }))
  await page.route('**/api/v1/members/me', (r) => r.fulfill({ json: member }))
  await page.route('**/api/v1/auth/logout', (r) =>
    ++writes === 1
      ? r.fulfill({ status: 503, json: { code: 'AUTH_SERVICE_UNAVAILABLE' } })
      : r.fulfill({ status: 204 }),
  )
  await page.goto('/profile')
  await page.getByRole('button', { name: '로그아웃', exact: true }).click()
  await expect(page.locator('main')).not.toContainText(member.email)
  const retryResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/auth/logout') &&
      response.status() === 204,
  )
  await page
    .getByRole('button', { name: '로그아웃 다시 시도', exact: true })
    .click()
  await retryResponse
  await expect(
    page.getByRole('button', { name: '로그아웃 다시 시도', exact: true }),
  ).toHaveCount(0)
  expect(writes).toBe(2)
})
