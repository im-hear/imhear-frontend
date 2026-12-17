import {
  expect,
  test,
  type APIRequestContext,
  type Page,
  type CDPSession,
} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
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
  expect(detail.HTML).toContain('cid:imhear-logo')
  const match = /\/auth\/confirm#token=([A-Za-z0-9_-]{43})/.exec(detail.Text)
  if (!match?.[1])
    throw new Error('Verification proof missing from test mailbox')
  return match[1]
}
async function confirmEmail(
  page: Page,
  request: APIRequestContext,
  email: string,
) {
  const token = await mailProof(request, email)
  await page.goto('/auth/confirm#token=' + token)
  await expect(page).toHaveURL('http://localhost:5173/auth/confirm')
  await expect(page.locator('body')).not.toContainText(token)
  await page.getByRole('button', { name: '이메일 확인', exact: true }).click()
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
test('real signup login and recovery use a virtual WebAuthn device and Spring', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(90000)
  const health = await request.get('http://127.0.0.1:8081/actuator/health')
  expect(health.status()).toBe(200)
  const cdp = await context.newCDPSession(page)
  let authenticatorId = await virtualDevice(cdp)
  const email = 'browser-' + crypto.randomUUID() + '@example.com'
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
    page.getByRole('heading', { name: '이제 패스키를 등록할게요' }),
  ).toBeVisible()
  await page.getByLabel(/서비스 이용 안내에 동의/).check()
  await page.getByLabel(/개인정보 처리 안내에 동의/).check()
  await expect(page.getByLabel(/투자성향 정보 제공에 동의/)).not.toBeChecked()
  const enrolledResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/auth/passkeys/register'),
  )
  await page.getByRole('button', { name: '패스키 등록하고 가입하기' }).click()
  expect((await enrolledResponse).status()).toBe(200)
  await expect(
    page.getByRole('heading', { name: '복구 코드를 저장해 주세요' }),
  ).toBeVisible()
  let codes = (await page.getByLabel('복구 코드 8개').inputValue()).split('\n')
  expect(codes).toHaveLength(8)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    codes[0],
  )
  const oldCredential = (
    await cdp.send('WebAuthn.getCredentials', { authenticatorId })
  ).credentials[0]
  await page.getByRole('button', { name: '완료', exact: true }).click()
  await page.goto('/profile')
  await page.getByRole('button', { name: '로그아웃', exact: true }).click()
  await page.goto('/login')
  const signedInResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/auth/passkeys/login'),
  )
  await page
    .getByRole('button', { name: '패스키로 로그인', exact: true })
    .click()
  const signedIn = await signedInResponse
  expect(signedIn.status()).toBe(200)
  let oldAccess = (await signedIn.json()).accessToken as string
  if (process.env.AUTH_PERFORMANCE === '1') {
    const elapsed: number[] = []
    for (let index = 0; index < 14; index++) {
      await page.goto('/login')
      const response = page.waitForResponse((value) =>
        value.url().endsWith('/api/v1/auth/passkeys/login'),
      )
      await page
        .getByRole('button', { name: '패스키로 로그인', exact: true })
        .click()
      const result = await response
      expect(result.status()).toBe(200)
      oldAccess = (await result.json()).accessToken as string
      await result.finished()
      const timing = result.request().timing()
      if (index >= 2) elapsed.push(timing.responseEnd - timing.requestStart)
      await expect(page).toHaveURL(/\/home$/)
    }
    elapsed.sort((a, b) => a - b)
    const p50 = elapsed[Math.ceil(elapsed.length * 0.5) - 1]!
    const p95 = elapsed[Math.ceil(elapsed.length * 0.95) - 1]!
    console.log(
      JSON.stringify({
        scenario: 'passkey-login-post-local',
        warmup: 2,
        samples: elapsed.length,
        concurrency: 1,
        p50Ms: p50,
        p95Ms: p95,
        errors: 0,
      }),
    )
    expect(p95, 'local proposed budget, excludes OS user time').toBeLessThan(
      500,
    )
  }
  await expect(page).toHaveURL(/\/home$/)
  expect(
    (
      await request.get('http://127.0.0.1:8081/api/v1/members/me', {
        headers: { Authorization: 'Bearer ' + oldAccess },
      })
    ).status(),
  ).toBe(200)
  await page.goto('/security')
  const renewed = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/members/security/recovery-codes/confirm'),
  )
  await page
    .getByRole('button', { name: '복구 코드 새로 발급', exact: true })
    .click()
  expect((await renewed).status()).toBe(200)
  await expect(
    page.getByRole('heading', { name: '새 복구 코드를 저장해 주세요' }),
  ).toBeVisible()
  const nextCodes = (await page.getByLabel('복구 코드 8개').inputValue()).split(
    '\n',
  )
  expect(nextCodes).toHaveLength(8)
  expect(nextCodes[0]).not.toBe(codes[0])
  codes = nextCodes
  expect(
    (
      await request.get('http://127.0.0.1:8081/api/v1/members/me', {
        headers: { Authorization: 'Bearer ' + oldAccess },
      })
    ).status(),
  ).toBe(401)
  await page.getByRole('button', { name: '완료', exact: true }).click()
  await page.goto('/recover')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  await confirmEmail(page, request, email)
  await expect(
    page.getByRole('heading', { name: '새 패스키로 다시 시작해요' }),
  ).toBeVisible()
  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId })
  authenticatorId = await virtualDevice(cdp)
  await page.getByLabel('복구 코드', { exact: true }).fill(codes[0]!)
  const recovered = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/auth/passkeys/register'),
  )
  await page
    .getByRole('button', { name: '새 패스키 등록하기', exact: true })
    .click()
  expect((await recovered).status()).toBe(200)
  await expect(
    page.getByRole('heading', { name: '복구 코드를 저장해 주세요' }),
  ).toBeVisible()
  expect(
    (
      await request.get('http://127.0.0.1:8081/api/v1/members/me', {
        headers: { Authorization: 'Bearer ' + oldAccess },
      })
    ).status(),
  ).toBe(401)
  await page.getByRole('button', { name: '완료', exact: true }).click()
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
    .getByRole('button', { name: '패스키로 로그인', exact: true })
    .click()
  await expect(page.getByRole('alert')).toContainText(
    '패스키를 확인하지 못했어요',
  )
})
