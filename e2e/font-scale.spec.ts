import { expect, test } from '@playwright/test'

test('horizontal font scale supports keyboard steps and persists without changing theme', async ({
  page,
}) => {
  await page.goto('/settings')
  const scale = page.getByRole('group', { name: '화면 글자 크기' })
  await expect(scale).toBeVisible()
  await scale
    .getByRole('button', { name: '기본, 100퍼센트', exact: true })
    .focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('.font-scale-current')).toHaveText(
    '조금 크게 · 112.5%',
  )
  await scale
    .getByRole('button', { name: '아주 크게, 200퍼센트', exact: true })
    .click()
  await page.reload()
  await expect(
    scale.getByRole('button', { name: '아주 크게, 200퍼센트', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  const prefs = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('imhear.preferences.v1')!),
  )
  expect(prefs.fontScale).toBe(2)
  expect(prefs.theme).toBe('default')
  expect(prefs.mode).toBe('large')
})
