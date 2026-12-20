import { test, expect } from './fixtures'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('imhear.preferences.v1'))
      localStorage.setItem(
        'imhear.preferences.v1',
        JSON.stringify({
          mode: 'voice',
          voiceHelpSeen: true,
          focusSpeech: false,
        }),
      )
  })
})

test('arrows move focus and Backspace returns to the previous app route without editing side effects', async ({
  page,
}) => {
  await page.goto('/home')
  const brand = page.getByRole('link', { name: 'ImHear 홈', exact: true })
  const profile = page.getByRole('link', { name: '내 프로필', exact: true })
  await brand.focus()
  await page.keyboard.press('ArrowRight')
  await expect(profile).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(brand).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/profile$/)
  await page.keyboard.press('Backspace')
  await expect(page).toHaveURL(/\/home$/)
  await page
    .getByRole('navigation', { name: '상단 메뉴' })
    .getByRole('link', { name: '종목 검색', exact: true })
    .click()
  const search = page.getByRole('searchbox')
  await search.fill('삼성')
  await page.keyboard.press('Backspace')
  await expect(search).toHaveValue('삼')
  await expect(page).toHaveURL(/\/search$/)
  await page.keyboard.press('ArrowDown')
  await expect(search).toBeFocused()
})

test('selected settings use brand blue and white and both modes share contrast previews', async ({
  page,
}) => {
  await page.goto('/settings')
  await expect(page.locator('.theme-preview')).toHaveCount(3)
  for (const theme of ['default', 'light', 'dark']) {
    await page.evaluate(
      (theme) => (document.documentElement.dataset.theme = theme),
      theme,
    )
    const selected = page
      .getByRole('group', { name: 'A 키로 에이전트 호출' })
      .getByRole('button', { name: '켜기', exact: true })
    const colors = await selected.evaluate((el) => ({
      background: getComputedStyle(el).backgroundColor,
      color: getComputedStyle(el).color,
    }))
    expect(colors).toEqual({
      background: 'rgb(29, 78, 216)',
      color: 'rgb(255, 255, 255)',
    })
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([])
  }
  await page.getByRole('button', { name: '큰 글씨 모드', exact: true }).click()
  await expect(page.locator('.theme-preview')).toHaveCount(3)
  await expect(page.locator('.account-card')).toHaveCount(0)
})

test('help describes arrows, Backspace and A and modal shortcuts never navigate away', async ({
  page,
}) => {
  await page.goto('/home')
  await page.getByRole('button', { name: '조작 도움말', exact: true }).click()
  const help = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(help).toContainText('Backspace')
  await expect(help).toContainText('방향키')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('a')
  await expect(help).toBeVisible()
  await expect(page).toHaveURL(/\/home$/)
})

test('Backspace never leaves the app when no internal previous route exists', async ({
  page,
}) => {
  await page.goto('/profile')
  await page.getByRole('heading', { name: '내 프로필', exact: true }).focus()
  await page.keyboard.press('Backspace')
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.locator('.page-reader-status')).toContainText(
    '이전 페이지가 없어요',
  )
})

test('arrow focus stays clear of the fixed mobile navigation', async ({
  page,
}) => {
  await page.goto('/settings')
  await page
    .getByRole('button', {
      name: '어두운 고대비 어두운 배경, 밝은 글자',
      exact: true,
    })
    .focus()
  await page.keyboard.press('ArrowDown')
  const target = await page.locator(':focus').boundingBox()
  const footer = await page
    .getByRole('navigation', { name: '하단 메뉴' })
    .boundingBox()
  expect(target!.y + target!.height).toBeLessThanOrEqual(footer!.y)
})
