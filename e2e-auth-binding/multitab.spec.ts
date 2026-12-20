import {
  expect,
  test,
  type Page,
  type APIRequestContext,
} from '@playwright/test'
import { confirmEmail } from '../e2e-auth/helpers/mail'
async function verify(
  page: Page,
  request: APIRequestContext,
  email: string,
  reset = false,
) {
  await page.goto(reset ? '/recover' : '/signup')
  const change = page.getByRole('button', {
    name: '이메일 주소 바꾸기',
    exact: true,
  })
  await expect
    .poll(
      async () =>
        (await change.isVisible()) ||
        (await page.getByLabel('이메일', { exact: true }).isVisible()),
    )
    .toBe(true)
  if (await change.isVisible()) await change.click()
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page
    .getByRole('button', { name: '이메일 확인하기', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '메일을 확인해 주세요' }),
  ).toBeVisible()
  return confirmEmail(
    page,
    request,
    email,
    reset ? '비밀번호 재설정을 위한 이메일 확인' : '가입을 위한 이메일 확인',
  )
}
async function signup(page: Page, password = '12345678') {
  await page.getByLabel('비밀번호', { exact: true }).fill(password)
  await page.getByLabel(/서비스 이용 안내에 동의/).check()
  await page.getByLabel(/개인정보 처리 안내에 동의/).check()
  const response = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/password/signup'),
  )
  await page.getByRole('button', { name: '가입 완료', exact: true }).click()
  return response
}
async function login(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('이메일', { exact: true }).fill(email)
  await page.getByLabel('비밀번호', { exact: true }).fill(password)
  const response = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/password/login'),
  )
  await page.getByRole('button', { name: '로그인', exact: true }).click()
  return response
}
test('a second signup tab cannot substitute its email for the first tab', async ({
  page,
  context,
  request,
}) => {
  const first = 'tab-first-' + crypto.randomUUID() + '@example.com',
    second = 'tab-second-' + crypto.randomUUID() + '@example.com'
  const firstFlow = await verify(page, request, first)
  const other = await context.newPage()
  const secondFlow = await verify(other, request, second)
  expect(firstFlow.verificationId === secondFlow.verificationId).toBe(false)
  const rejected = await signup(page, 'first-password-123')
  expect(rejected.status()).toBe(409)
  expect((await rejected.json()).code).toBe(
    'EMAIL_VERIFICATION_CONTEXT_MISMATCH',
  )
  await expect(page.getByLabel('이메일', { exact: true })).toBeFocused()
  await expect(page.getByLabel('이메일', { exact: true })).toHaveValue(first)
  await expect(page.getByRole('alert')).toContainText('다른 탭')
  expect((await signup(other, 'second-password-123')).status()).toBe(200)
  expect((await login(page, first, 'first-password-123')).status()).toBe(401)
  expect((await login(page, second, 'second-password-123')).status()).toBe(200)
})
test('a stale reset tab cannot change either account or consume the other tabs proof', async ({
  page,
  context,
  request,
}) => {
  const first = 'reset-first-' + crypto.randomUUID() + '@example.com',
    second = 'reset-second-' + crypto.randomUUID() + '@example.com'
  await verify(page, request, first)
  expect((await signup(page)).status()).toBe(200)
  await verify(page, request, second)
  expect((await signup(page)).status()).toBe(200)
  await verify(page, request, first, true)
  const other = await context.newPage()
  await verify(other, request, second, true)
  await page
    .getByLabel('새 비밀번호', { exact: true })
    .fill('first-replacement-123')
  const denied = page.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/password/reset'),
  )
  await page.getByRole('button', { name: '비밀번호 변경', exact: true }).click()
  expect((await denied).status()).toBe(409)
  await expect(page.getByLabel('이메일', { exact: true })).toHaveValue(first)
  expect((await login(page, first, '12345678')).status()).toBe(200)
  expect((await login(page, second, '12345678')).status()).toBe(200)
  await other
    .getByLabel('새 비밀번호', { exact: true })
    .fill('second-replacement-123')
  const reset = other.waitForResponse((r) =>
    r.url().endsWith('/api/v1/auth/password/reset'),
  )
  await other
    .getByRole('button', { name: '비밀번호 변경', exact: true })
    .click()
  expect((await reset).status()).toBe(204)
  expect((await login(page, first, '12345678')).status()).toBe(200)
  expect((await login(page, second, 'second-replacement-123')).status()).toBe(
    200,
  )
})
