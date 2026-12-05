import { expect, test } from '@playwright/test'

test('horizontal font scale supports keyboard steps and persists without changing theme', async ({
  page,
}) => {
  await page.goto('/settings')
  const scale = page.getByRole('slider', { name: '화면 글자 크기' })
  await expect(scale).toBeVisible()
  await scale.focus()
  await page.keyboard.press('ArrowRight')
  await expect(scale).toHaveAttribute(
    'aria-valuetext',
    '조금 크게, 112.5퍼센트',
  )
  await expect(page.locator('.font-scale-current')).toHaveText('112.5%')
  await page.keyboard.press('End')
  await expect(scale).toHaveAttribute('aria-valuetext', '아주 크게, 200퍼센트')
  await page.reload()
  await expect(scale).toHaveValue('4')
  const prefs = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('imhear.preferences.v1')!),
  )
  expect(prefs.fontScale).toBe(2)
  expect(prefs.theme).toBe('default')
  expect(prefs.mode).toBe('large')
})
