import { test, expect } from './fixtures'

test('first voice selection shows help once per device while manual help remains available', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('imhear.preferences.v1'))
      localStorage.setItem(
        'imhear.preferences.v1',
        JSON.stringify({
          mode: 'large',
          autoHelp: true,
          assistedNavigation: true,
        }),
      )
  })
  await page.goto('/')
  const help = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(help).toHaveCount(0)
  await page
    .getByRole('link', { name: '음성 모드로 시작', exact: true })
    .click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(help).toBeVisible()
  await help
    .getByRole('button', { name: '안내를 확인했어요', exact: true })
    .click()
  await page.goto('/settings')
  await page.getByRole('button', { name: '큰 글씨 모드', exact: true }).click()
  await page.getByRole('button', { name: '음성 모드', exact: true }).click()
  await expect(help).toHaveCount(0)
  await page.reload()
  await expect(help).toHaveCount(0)
  await expect(page.getByRole('group', { name: '첫 조작 안내' })).toHaveCount(0)
  await expect(page.getByRole('group', { name: '앱 보조 탐색' })).toHaveCount(0)
  await expect(
    page.getByRole('region', { name: '스와이프 탐색 영역' }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: '조작 도움말', exact: true }).click()
  await expect(help).toBeVisible()
  await page.keyboard.press('Escape')
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('imhear.preferences.v1')!)
          .voiceHelpSeen,
    ),
  ).toBe(true)
})
