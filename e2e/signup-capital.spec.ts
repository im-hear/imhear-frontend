import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({
        mode: 'voice',
        autoHelp: false,
        assistedNavigation: true,
        focusSpeech: true,
      }),
    )
    const spoken: string[] = []
    class Utterance {
      constructor(public text: string) {}
    }
    Object.assign(window, {
      SpeechSynthesisUtterance: Utterance,
      __capitalSpoken: spoken,
    })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel() {},
        speak(utterance: Utterance) {
          spoken.push(utterance.text)
        },
      },
    })
  })
})
test('signup capital is a named native radio group with keyboard selection and required feedback', async ({
  page,
}) => {
  await page.goto('/signup')
  const group = page.getByRole('group', { name: '시작할 모의투자 자금' })
  await expect(group).toBeVisible()
  for (const name of ['500만 원', '1,000만 원', '5,000만 원', '1억 원'])
    await expect(
      group.getByRole('radio', { name, exact: true }),
    ).not.toBeChecked()
  await page.getByLabel('이메일', { exact: true }).fill('demo@example.test')
  await page.getByLabel('비밀번호', { exact: true }).fill('PrivatePassword!')
  await page
    .getByLabel('비밀번호 확인', { exact: true })
    .fill('PrivatePassword!')
  await page
    .getByRole('button', { name: '이메일로 가입하기', exact: true })
    .click()
  await expect(
    page.getByText('시작할 모의투자 자금을 선택해주세요.', { exact: true }),
  ).toBeVisible()
  const first = group.getByRole('radio', { name: '500만 원', exact: true })
  await expect(first).toBeFocused()
  await first.press('Space')
  await expect(first).toBeChecked()
  await first.press('ArrowDown')
  await expect(
    group.getByRole('radio', { name: '1,000만 원', exact: true }),
  ).toBeChecked()
  await group.getByRole('radio', { name: '1억 원', exact: true }).check()
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as { __capitalSpoken: string[] }
        ).__capitalSpoken.some(
          (text) => text.includes('1억 원') && text.includes('선택됨'),
        ),
      ),
    )
    .toBe(true)
  await page
    .getByRole('button', { name: '이메일로 가입하기', exact: true })
    .click()
  await expect(page.locator('.auth-status')).toContainText(
    '입력 내용은 전송하거나 저장하지 않았어요',
  )
  await page.goto('/login')
  await expect(
    page.getByRole('group', { name: '시작할 모의투자 자금' }),
  ).toHaveCount(0)
})
