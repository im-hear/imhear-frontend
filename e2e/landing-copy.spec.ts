import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    ),
  )
})

test('landing presents two large mode choices on one row without investment-practice copy', async ({
  page,
}) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: '어떤 화면으로 시작할까요?' }),
  ).toBeVisible()
  await expect(page.locator('.landing-mode-card')).toHaveCount(2)
  await expect(page.locator('main')).not.toContainText('투자를 연습')
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 960 })
    const boxes = await page
      .locator('.landing-mode-card')
      .evaluateAll((cards) =>
        cards.map((card) => ({
          top: card.getBoundingClientRect().top,
          width: card.getBoundingClientRect().width,
        })),
      )
    expect(Math.abs(boxes[0]!.top - boxes[1]!.top)).toBeLessThan(2)
    expect(boxes.every((box) => box.width >= 130)).toBe(true)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page
    .getByRole('link', { name: '큰 글씨 모드로 시작', exact: true })
    .focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/setup$/)
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('imhear.preferences.v1')!).mode,
    ),
  ).toBe('large')
})

test('help starts concise and advanced navigation settings remain available', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: '조작 도움말', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(dialog.getByText('키보드', { exact: true })).toBeVisible()
  await expect(
    dialog.getByRole('checkbox', { name: '앱 보조 탐색 사용' }),
  ).not.toBeVisible()
  await dialog.getByText('음성·탐색 설정', { exact: true }).click()
  await expect(
    dialog.getByRole('checkbox', { name: '앱 보조 탐색 사용' }),
  ).toBeVisible()
  await expect(
    dialog.getByRole('checkbox', { name: '초점 이동 시 항목 읽기' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('mode illustrations load and landing remains readable across themes and enlargement', async ({
  page,
}) => {
  await page.goto('/')
  const images = page.locator('.landing-mode-card img')
  await expect(images).toHaveCount(2)
  for (const img of await images.all()) {
    await expect
      .poll(async () =>
        img.evaluate((node) => (node as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0)
  }
  for (const theme of ['default', 'light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
    }, theme)
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([])
  }
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--font-scale', '2')
  })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})
