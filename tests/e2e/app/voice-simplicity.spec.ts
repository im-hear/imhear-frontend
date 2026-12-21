import { expect, test } from './fixtures'
import AxeBuilder from '@axe-core/playwright'

test('help has direct actions without settings toggles and restores focus', async ({
  page,
}) => {
  await page.addInitScript(
    () =>
      !localStorage.getItem('imhear.preferences.v1') &&
      localStorage.setItem(
        'imhear.preferences.v1',
        JSON.stringify({ mode: 'voice', autoHelp: false, screenReader: true }),
      ),
  )
  await page.goto('/home')
  const trigger = page.getByRole('button', { name: '조작 도움말', exact: true })
  await trigger.click()
  const help = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(help.getByRole('checkbox')).toHaveCount(0)
  await expect(help.getByRole('switch')).toHaveCount(0)
  await expect(help.locator('details')).toHaveCount(0)
  await expect(
    help.getByRole('button', { name: '화면읽기로 이용하기' }),
  ).toHaveCount(0)
  await expect(help.getByRole('link', { name: '음성·탐색 설정' })).toHaveCount(
    0,
  )
  expect((await help.boundingBox())!.width).toBeGreaterThan(350)
  await page.setViewportSize({ width: 1440, height: 960 })
  expect((await help.boundingBox())!.width).toBeGreaterThan(600)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

for (const mode of ['large', 'voice']) {
  test(`font size points apply only after activation in ${mode} mode`, async ({
    page,
  }) => {
    await page.addInitScript(
      (mode) =>
        !localStorage.getItem('imhear.preferences.v1') &&
        localStorage.setItem(
          'imhear.preferences.v1',
          JSON.stringify({
            mode,
            autoHelp: false,
            fontScale: 1,
            screenReader: true,
          }),
        ),
      mode,
    )
    await page.goto('/settings')
    const points = page.getByRole('group', { name: '화면 글자 크기' })
    await expect(points.getByRole('button')).toHaveCount(5)
    await points
      .getByRole('button', { name: '기본, 100퍼센트', exact: true })
      .focus()
    await page.keyboard.press('Tab')
    await expect(
      points.getByRole('button', {
        name: '조금 크게, 112.5퍼센트',
        exact: true,
      }),
    ).toBeFocused()
    expect(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('imhear.preferences.v1')!).fontScale,
      ),
    ).toBe(1)
    await page.keyboard.press('Enter')
    await expect(
      points.getByRole('button', {
        name: '조금 크게, 112.5퍼센트',
        exact: true,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(
      points.getByRole('button', {
        name: '조금 크게, 112.5퍼센트',
        exact: true,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByRole('button', {
        name: '재생 중인 소리 모두 중지',
        exact: true,
      }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: '모든 소리 중지', exact: true }),
    ).toBeVisible()
  })
}

test('voice home retains the original cards and essential routes remain keyboard reachable', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'voice', autoHelp: false, screenReader: true }),
    ),
  )
  await page.goto('/home')
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'voice')
  await expect(page.locator('.agent-promo')).toBeVisible()
  await expect(page.locator('.agent-promo .three-d--agent')).toBeVisible()
  await expect(page.locator('.market-overview')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: '관심종목', exact: true }),
  ).toBeVisible()
  await page
    .locator('.news-panel')
    .getByRole('link', { name: '뉴스 더 보기' })
    .focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/news\?symbol=005930&type=news$/)
  await expect(
    page.getByRole('heading', { name: '뉴스·공시', exact: true }),
  ).toBeVisible()
})

test('large mode size controls and settings reflow at 320px and 200%', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false }),
    ),
  )
  await page.goto('/settings')
  await page
    .getByRole('button', { name: '아주 크게, 200퍼센트', exact: true })
    .click()
  await page.setViewportSize({ width: 320, height: 900 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await expect(
    page.getByRole('group', { name: '화면 글자 크기' }),
  ).toBeVisible()
})

test('voice settings, help and size points reflow with accessible themes', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'voice', autoHelp: false, screenReader: true }),
    ),
  )
  await page.goto('/settings')
  for (const theme of ['default', 'light', 'dark']) {
    await page.evaluate(
      (theme) => (document.documentElement.dataset.theme = theme),
      theme,
    )
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([])
  }
  await page
    .getByRole('button', { name: '아주 크게, 200퍼센트', exact: true })
    .click()
  await page.setViewportSize({ width: 320, height: 900 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.getByRole('button', { name: '조작 도움말', exact: true }).click()
  const help = page.getByRole('dialog', { name: '조작 도움말' })
  expect(
    await help.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true)
  await help
    .getByRole('button', { name: '안내를 확인했어요', exact: true })
    .focus()
  await page.keyboard.press('Enter')
  await expect(help).toHaveCount(0)
})
