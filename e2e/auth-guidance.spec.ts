import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const expired = { code: 'PASSKEY_FLOW_EXPIRED', status: 400 }
test('checking before opening email stays pending instead of showing an expired error', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { token: 'test-csrf', headerName: 'X-CSRF-TOKEN' } }),
  )
  await page.route('**/api/v1/auth/passkeys/flow', (r) =>
    r.fulfill({ status: 400, json: expired }),
  )
  await page.route('**/api/v1/auth/passkeys/email', (r) =>
    r.fulfill({ status: 202 }),
  )
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill('pending@example.com')
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await page.getByRole('button', { name: '확인 후 계속', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.auth-notice[role="status"]')).toContainText(
    '아직 이메일 확인을 기다리고 있어요',
  )
  await expect(page).toHaveURL(/\/signup$/)
})
test('an email confirmation page opened without its link does not offer a failing confirm action', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/passkeys/flow', (r) =>
    r.fulfill({ status: 400, json: expired }),
  )
  await page.goto('/auth/confirm')
  await expect(
    page.getByText('메일 안의 확인 링크를 열어 주세요.', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: '이메일 확인', exact: true }),
  ).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a failed email request shows a persistent card and toast without leaking provider details', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/passkeys/flow', (r) =>
    r.fulfill({ status: 400, json: expired }),
  )
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { token: 'csrf', headerName: 'X-CSRF-TOKEN' } }),
  )
  let writes = 0
  await page.route('**/api/v1/auth/passkeys/email', (r) => {
    writes++
    return r.fulfill({
      status: 503,
      json: {
        code: 'AUTH_SERVICE_UNAVAILABLE',
        detail: 'private smtp credentials',
      },
    })
  })
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill('error@example.com')
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(page.getByRole('alert')).toContainText(
    '인증 서비스에 연결할 수 없어요',
  )
  await expect(page.locator('.page-reader-status')).toBeVisible()
  await expect(page.locator('body')).not.toContainText(
    'private smtp credentials',
  )
  await expect(page.getByLabel('이메일', { exact: true })).toBeEnabled()
  expect(writes).toBe(1)
})

test('a verified flow for another email never completes the current pending address', async ({
  page,
}) => {
  let reads = 0
  await page.route('**/api/v1/auth/passkeys/flow', (r) =>
    ++reads === 1
      ? r.fulfill({ status: 400, json: expired })
      : r.fulfill({ json: { purpose: 'SIGNUP', email: 'other@example.com' } }),
  )
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { token: 'csrf', headerName: 'X-CSRF-TOKEN' } }),
  )
  await page.route('**/api/v1/auth/passkeys/email', (r) =>
    r.fulfill({ status: 202 }),
  )
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill('pending@example.com')
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await page.getByRole('button', { name: '확인 후 계속', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  await expect(page.locator('.auth-notice')).toContainText(
    '입력한 이메일의 확인 링크를 열어 주세요',
  )
  await expect(page.getByRole('button', { name: /다시 보내기/ })).toBeDisabled()
})

test('a consumed email proof has an actionable replacement link rather than a dead end', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { token: 'csrf', headerName: 'X-CSRF-TOKEN' } }),
  )
  await page.route('**/api/v1/auth/passkeys/email/confirm', (r) =>
    r.fulfill({ status: 400, json: expired }),
  )
  await page.goto('/auth/confirm#token=' + 'A'.repeat(43))
  await page.getByRole('button', { name: '이메일 확인', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(
    '가장 최근 메일을 열거나 새 메일을 받아 주세요',
  )
  await expect(
    page.getByRole('link', { name: '가입 메일 다시 받기' }),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/confirm$/)
})

test('an expired confirmed signup restarts email verification without losing navigation', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/passkeys/flow', (r) =>
    r.fulfill({ json: { purpose: 'SIGNUP', email: 'owner@example.com' } }),
  )
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { token: 'csrf', headerName: 'X-CSRF-TOKEN' } }),
  )
  await page.route('**/api/v1/auth/password/signup', (r) =>
    r.fulfill({ status: 400, json: expired }),
  )
  await page.goto('/signup')
  await page.getByLabel('비밀번호', { exact: true }).fill('12345678')
  await page.getByLabel(/서비스 이용 안내에 동의/).check()
  await page.getByLabel(/개인정보 처리 안내에 동의/).check()
  await page.getByRole('button', { name: '가입 완료', exact: true }).click()
  await page
    .getByRole('button', { name: '이메일 다시 확인하기', exact: true })
    .click()
  await expect(page.getByLabel('이메일', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('moving from email wait to password never marks untouched fields as invalid', async ({
  page,
}) => {
  let verified = false
  await page.route('**/api/v1/auth/passkeys/flow', (r) =>
    r.fulfill(
      verified
        ? { json: { purpose: 'SIGNUP', email: 'owner@example.com' } }
        : { status: 400, json: expired },
    ),
  )
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { token: 'csrf', headerName: 'X-CSRF-TOKEN' } }),
  )
  await page.route('**/api/v1/auth/passkeys/email', (r) =>
    r.fulfill({ status: 202 }),
  )
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill('owner@example.com')
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  verified = true
  await page.getByRole('button', { name: '확인 후 계속', exact: true }).click()
  await expect(page.getByLabel('비밀번호', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'false',
  )
  await expect(
    page.getByText('비밀번호를 8~128자로 입력해 주세요.', { exact: true }),
  ).toHaveCount(0)
  await expect(page.getByLabel(/서비스 이용 안내에 동의/)).toHaveAttribute(
    'aria-invalid',
    'false',
  )
})

test('the first invalid signup field receives focus before later agreement fields', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/passkeys/flow', (r) =>
    r.fulfill({ json: { purpose: 'SIGNUP', email: 'owner@example.com' } }),
  )
  await page.goto('/signup')
  await page.getByRole('button', { name: '가입 완료', exact: true }).click()
  await expect(page.getByLabel('비밀번호', { exact: true })).toBeFocused()
  await page.getByLabel('비밀번호', { exact: true }).fill('12345678')
  await page.getByRole('button', { name: '가입 완료', exact: true }).click()
  await expect(page.getByLabel(/서비스 이용 안내에 동의/)).toBeFocused()
})

test('error toast preserves text contrast at the first animation frame in every theme', async ({
  page,
}) => {
  test.setTimeout(60000)
  for (const theme of ['default', 'light', 'dark']) {
    await page.addInitScript(
      (theme) =>
        localStorage.setItem(
          'imhear.preferences.v1',
          JSON.stringify({
            mode: 'large',
            theme,
            voiceHelpSeen: true,
            speech: false,
            focusSpeech: false,
          }),
        ),
      theme,
    )
    await page.route('**/api/v1/auth/passkeys/flow', (r) =>
      r.fulfill({ status: 400, json: expired }),
    )
    await page.route('**/api/v1/auth/csrf', (r) =>
      r.fulfill({ json: { token: 'csrf', headerName: 'X-CSRF-TOKEN' } }),
    )
    await page.route('**/api/v1/auth/passkeys/email', (r) =>
      r.fulfill({ status: 503, json: { code: 'AUTH_SERVICE_UNAVAILABLE' } }),
    )
    await page.goto('/signup')
    await page.getByLabel('이메일', { exact: true }).fill('error@example.com')
    await page
      .getByRole('button', { name: '이메일 확인하기', exact: true })
      .click()
    const toast = page.locator('.page-reader-status')
    await expect(toast).toBeVisible()
    await toast.locator('button').hover()
    await toast.evaluate((element) => {
      for (const animation of element.getAnimations()) {
        animation.pause()
        animation.currentTime = 0
      }
    })
    expect(
      await toast.evaluate((element) => getComputedStyle(element).opacity),
    ).toBe('1')
    expect(
      (await new AxeBuilder({ page }).withRules(['color-contrast']).analyze())
        .violations,
    ).toEqual([])
  }
})
