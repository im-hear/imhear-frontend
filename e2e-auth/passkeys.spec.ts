import {
  expect,
  test,
  type APIRequestContext,
  type Page,
  type CDPSession,
} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const runtimeErrors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  runtimeErrors.set(page, errors)
  page.on('pageerror', (error) => errors.push(error.name))
})
test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page)).toEqual([])
})
async function virtualDevice(cdp: CDPSession) {
  await cdp.send('WebAuthn.enable')
  return (
    await cdp.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    })
  ).authenticatorId as string
}
async function mailProof(
  request: APIRequestContext,
  email: string,
  action = '가입을 위한 이메일 확인',
): Promise<string> {
  const index = await (
    await request.get('http://127.0.0.1:18035/api/v1/messages')
  ).json()
  const row = index.messages.find(
    (item: { To: { Address: string }[] }) => item.To[0]?.Address === email,
  )
  expect(row, 'Mailpit contains the requested test email').toBeTruthy()
  const detail = await (
    await request.get('http://127.0.0.1:18035/api/v1/message/' + row.ID)
  ).json()
  expect(detail.Subject).toContain(action)
  expect(
    detail.HTML.includes('cid:imhear-logo'),
    'branded email embeds its logo',
  ).toBe(true)
  expect(
    detail.HTML.includes(action),
    'HTML email matches the requested purpose',
  ).toBe(true)
  expect(
    detail.Text.includes(action),
    'plain text email matches the requested purpose',
  ).toBe(true)
  const match = /\/auth\/confirm#token=([A-Za-z0-9_-]{43})/.exec(detail.Text)
  if (!match?.[1])
    throw new Error('Verification proof missing from test mailbox')
  return match[1]
}
async function confirmEmail(
  page: Page,
  request: APIRequestContext,
  email: string,
  action = '가입을 위한 이메일 확인',
) {
  const token = await mailProof(request, email, action)
  await page.goto('/auth/confirm#token=' + token)
  await expect(page).toHaveURL('http://localhost:5173/auth/confirm')
  await expect(page.locator('body')).not.toContainText(token)
  const confirmation = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/passkeys/email/confirm'),
  )
  await page.getByRole('button', { name: '이메일 확인', exact: true }).click()
  const response = await confirmation
  expect(response.status()).toBe(200)
  const flow = await response.json()
  const destination =
    flow.purpose === 'RECOVER'
      ? '/recover/passkey'
      : flow.purpose === 'PASSWORD_RESET'
        ? '/recover'
        : '/signup'
  await expect(page).toHaveURL('http://localhost:5173' + destination)
}
test('choosing a mode opens login directly and ordinary signup has only email', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: '음성 모드로 시작' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '안내를 확인했어요' })
    .click()
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await expect(
    page.getByRole('heading', { name: '로그인', exact: true }),
  ).toBeVisible()
  await page.getByRole('link', { name: '이메일로 회원가입' }).click()
  await expect(page.getByLabel('이메일', { exact: true })).toBeVisible()
  await expect(page.locator('input[type="password"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /카카오|Google/ })).toHaveCount(
    0,
  )
  await page.getByLabel('이메일', { exact: true }).focus()
  await page.keyboard.type('invalid')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('이메일', { exact: true })).toBeFocused()
  await expect(page.getByLabel('이메일', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  )
})
for (const mode of ['large', 'voice'])
  for (const theme of ['default', 'light', 'dark']) {
    test(
      'auth contrast and keyboard ' + mode + ' ' + theme,
      async ({ page }) => {
        await page.addInitScript(
          ({ mode, theme }) =>
            localStorage.setItem(
              'imhear.preferences.v1',
              JSON.stringify({
                mode,
                theme,
                fontScale: 1,
                voiceHelpSeen: true,
                speech: false,
                focusSpeech: false,
              }),
            ),
          { mode, theme },
        )
        for (const route of ['/login', '/signup', '/recover']) {
          await page.goto(route)
          const report = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
            .analyze()
          expect(report.violations).toEqual([])
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true)
        }
      },
    )
  }
test('password signup and optional passkey handle cancellation, password reset and device recovery', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(120000)
  expect(
    (await request.get('http://127.0.0.1:8081/actuator/health')).status(),
  ).toBe(200)
  const email = 'browser-' + crypto.randomUUID() + '@example.com'
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: '확인 후 계속', exact: true })
    .press('Enter')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.auth-notice[role="status"]')).toContainText(
    '아직 이메일 확인을 기다리고 있어요',
  )
  const emailTab = await context.newPage()
  await confirmEmail(emailTab, request, email)
  await page.bringToFront()
  // Headless contexts do not consistently emit native window focus when switching pages.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await emailTab.close()
  await expect(
    page.getByRole('heading', { name: '비밀번호를 정해 주세요' }),
  ).toBeVisible()
  await page.getByLabel('비밀번호', { exact: true }).fill('1234567')
  await page
    .getByRole('button', { name: '가입 완료', exact: true })
    .press('Enter')
  await expect(page.getByLabel('비밀번호', { exact: true })).toBeFocused()
  await page.getByLabel('비밀번호', { exact: true }).fill('12345678')
  await page.getByLabel(/서비스 이용 안내에 동의/).check()
  await page.getByLabel(/개인정보 처리 안내에 동의/).check()
  await expect(page.getByLabel(/투자성향 정보 제공에 동의/)).not.toBeChecked()
  const signupResponse = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/password/signup'),
  )
  await page.getByRole('button', { name: '가입 완료', exact: true }).click()
  const signup = await signupResponse
  expect(signup.status()).toBe(200)
  expect((await signup.json()).recoveryCodes).toBeUndefined()
  await expect(
    page.getByRole('heading', { name: '가입이 완료됐어요' }),
  ).toBeVisible()
  await expect(page.getByLabel('복구 코드 8개')).toHaveCount(0)
  await page.getByRole('link', { name: '시작하기', exact: true }).click()
  await expect(page).toHaveURL(/\/home$/)
  await page.goto('/profile')
  await page.reload()
  await expect(
    page.getByRole('button', { name: '로그아웃', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: '로그아웃', exact: true }).click()
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  await confirmEmail(page, request, email)
  await expect(
    page.getByRole('heading', { name: '이미 가입한 이메일이에요' }),
  ).toBeFocused()
  await expect(
    page.getByRole('button', { name: '가입 완료', exact: true }),
  ).toHaveCount(0)
  await page.getByRole('link', { name: '로그인하기', exact: true }).click()
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page.getByLabel('비밀번호', { exact: true }).fill('12345678')
  const signedInResponse = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/password/login'),
  )
  await page.getByRole('button', { name: '로그인', exact: true }).click()
  const signedIn = await signedInResponse
  expect(signedIn.status()).toBe(200)
  const passwordAccess = (await signedIn.json()).accessToken as string
  await expect(page).toHaveURL(/\/home$/)
  await page.goto('/security')
  await expect(
    page.getByRole('button', { name: '간편인증 등록', exact: true }),
  ).toBeVisible()
  const cdp = await context.newCDPSession(page)
  let authenticatorId = await virtualDevice(cdp)
  await page.evaluate(() => {
    const real = navigator.credentials.create.bind(navigator.credentials)
    navigator.credentials.create = async (options) => {
      navigator.credentials.create = real
      void options
      throw new DOMException('cancelled', 'NotAllowedError')
    }
  })
  await page.getByLabel('현재 비밀번호', { exact: true }).fill('12345678')
  await page.getByRole('button', { name: '간편인증 등록', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(
    '기기 인증이 완료되지 않았어요',
  )
  await expect(
    page.getByRole('button', { name: '간편인증 등록', exact: true }),
  ).toBeEnabled()
  await page.getByLabel('현재 비밀번호', { exact: true }).fill('12345678')
  const attached = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/members/security/passkeys/confirm'),
  )
  await page.getByRole('button', { name: '간편인증 등록', exact: true }).click()
  expect((await attached).status()).toBe(200)
  await expect(
    page.getByText('간편인증을 사용할 준비가 됐어요.', { exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('복구 코드 8개')).toHaveCount(0)
  expect(
    (
      await request.get('http://127.0.0.1:8081/api/v1/members/me', {
        headers: { Authorization: 'Bearer ' + passwordAccess },
      })
    ).status(),
  ).toBe(401)
  await page.getByText('기기를 잃었을 때 대비하기', { exact: false }).click()
  const renewed = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/members/security/recovery-codes/confirm'),
  )
  await page
    .getByRole('button', { name: '복구 코드 새로 발급', exact: true })
    .click()
  const renew = await renewed
  expect(renew.status()).toBe(200)
  const oldAccess = (await renew.json()).authentication.accessToken as string
  const codes = (await page.getByLabel('복구 코드 8개').inputValue()).split(
    '\n',
  )
  expect(codes).toHaveLength(8)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    codes[0],
  )
  const oldCredential = (
    await cdp.send('WebAuthn.getCredentials', { authenticatorId })
  ).credentials[0]
  await page.goto('/recover')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  await confirmEmail(page, request, email, '비밀번호 재설정을 위한 이메일 확인')
  await page.getByLabel('새 비밀번호', { exact: true }).fill('new-password-123')
  const reset = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/password/reset'),
  )
  await page.getByRole('button', { name: '비밀번호 변경', exact: true }).click()
  expect((await reset).status()).toBe(204)
  await expect(page).toHaveURL(/\/login$/)
  expect(
    (
      await request.get('http://127.0.0.1:8081/api/v1/members/me', {
        headers: { Authorization: 'Bearer ' + oldAccess },
      })
    ).status(),
  ).toBe(401)
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page.getByLabel('비밀번호', { exact: true }).fill('12345678')
  await page.getByRole('button', { name: '로그인', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(
    '이메일 또는 비밀번호를 확인해 주세요',
  )
  await page.getByLabel('비밀번호', { exact: true }).fill('new-password-123')
  await page.getByRole('button', { name: '로그인', exact: true }).click()
  await expect(page).toHaveURL(/\/home$/)
  await page.goto('/security')
  await expect(
    page.getByText('간편인증을 사용할 준비가 됐어요.', { exact: true }),
  ).toBeVisible()
  await page.goto('/recover/passkey')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  await confirmEmail(page, request, email, '간편인증 복구를 위한 이메일 확인')
  await page.getByLabel('복구 코드', { exact: true }).fill(codes[0]!)
  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId })
  authenticatorId = await virtualDevice(cdp)
  const recovered = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/passkeys/register'),
  )
  await page
    .getByRole('button', { name: '새 패스키 등록하기', exact: true })
    .click()
  expect((await recovered).status()).toBe(200)
  await expect(
    page.getByRole('heading', { name: '간편인증을 복구했어요' }),
  ).toBeVisible()
  await expect(page.getByLabel('복구 코드 8개')).toHaveCount(0)
  await page
    .getByRole('button', { name: '복구 코드 저장 (선택)', exact: true })
    .click()
  await expect(page.getByLabel('복구 코드 8개')).toBeVisible()
  await page.goto('/profile')
  await page.getByRole('button', { name: '로그아웃', exact: true }).click()
  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId })
  authenticatorId = await virtualDevice(cdp)
  await cdp.send('WebAuthn.addCredential', {
    authenticatorId,
    credential: oldCredential,
  })
  await page.goto('/login')
  await page
    .getByRole('button', { name: '기기 인증으로 로그인', exact: true })
    .click()
  await expect(page.getByRole('alert')).toContainText(
    '패스키를 확인하지 못했어요',
  )
})

test('an unregistered password-reset email offers signup without an authentication or expiry loop', async ({
  page,
  request,
}) => {
  const email = 'unregistered-' + crypto.randomUUID() + '@example.com'
  await page.goto('/recover')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  const index = await (
    await request.get('http://127.0.0.1:18035/api/v1/messages')
  ).json()
  const row = index.messages.find(
    (item: { To: { Address: string }[] }) => item.To[0]?.Address === email,
  )
  const detail = await (
    await request.get('http://127.0.0.1:18035/api/v1/message/' + row.ID)
  ).json()
  expect(detail.Subject).toContain('비밀번호 재설정')
  await confirmEmail(page, request, email, '비밀번호 재설정을 위한 이메일 확인')
  await page.getByLabel('새 비밀번호', { exact: true }).fill('new-password-123')
  await page.getByRole('button', { name: '비밀번호 변경', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: '가입한 계정이 없어요', exact: true }),
  ).toBeFocused()
  await expect(
    page.getByRole('link', { name: '회원가입하기', exact: true }),
  ).toHaveAttribute('href', '/signup')
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations,
  ).toEqual([])
  await expect(
    page.getByRole('button', { name: '비밀번호 변경', exact: true }),
  ).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(
    '확인 시간이 만료되었어요',
  )
})

test('a used email link removes its invalid confirm action and offers another email', async ({
  page,
  request,
}) => {
  const email = 'used-link-' + crypto.randomUUID() + '@example.com'
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  const token = await mailProof(request, email)
  await confirmEmail(page, request, email)
  await expect(page.getByLabel('비밀번호', { exact: true })).toBeVisible()
  await page.goto('/auth/confirm#token=' + token)
  await page.getByRole('button', { name: '이메일 확인', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(
    '가장 최근 메일을 열거나 새 메일을 받아 주세요',
  )
  await expect(
    page.getByRole('button', { name: '이메일 확인', exact: true }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: '가입 메일 다시 받기', exact: true }),
  ).toBeFocused()
})
