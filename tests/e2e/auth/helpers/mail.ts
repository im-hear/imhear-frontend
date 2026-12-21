import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { mailpitPort } from '../../../../tools/auth-ci-contract.mjs'
const mailbox = 'http://127.0.0.1:' + mailpitPort(process.env.AUTH_MAILPIT_PORT)
export async function mailProof(
  request: APIRequestContext,
  email: string,
  action = '가입을 위한 이메일 확인',
): Promise<string> {
  const index = await (await request.get(mailbox + '/api/v1/messages')).json()
  const row = index.messages.find(
    (item: { To: { Address: string }[] }) => item.To[0]?.Address === email,
  )
  expect(row, 'Mailpit contains the requested test email').toBeTruthy()
  const detail = await (
    await request.get(mailbox + '/api/v1/message/' + row.ID)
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
export async function confirmEmail(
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
  return flow
}
