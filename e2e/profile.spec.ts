import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('header profile opens a guest account page with working destinations', async ({
  page,
}) => {
  await page.goto('/home')
  const header = page.getByRole('banner')
  await expect(header.getByText('미리보기', { exact: true })).toHaveCount(0)
  await header.getByRole('link', { name: '내 프로필', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/profile$/)
  await expect(
    page.getByRole('heading', { name: '내 프로필', exact: true }),
  ).toBeFocused()
  await expect(
    page.getByText('아직 로그인하지 않았어요', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: '로그인하기', exact: true }),
  ).toHaveAttribute('href', '/login')
  await expect(
    page.getByRole('link', { name: '회원가입', exact: true }),
  ).toHaveAttribute('href', '/signup')
  const main = page.getByRole('main')
  for (const [name, path] of [
    ['내 자산', '/assets'],
    ['관심 종목', '/watchlist'],
    ['주문·체결 내역', '/orders'],
    ['보기 설정', '/settings'],
    ['알림', '/notifications'],
  ]) {
    await main.getByRole('link', { name, exact: false }).click()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await header.getByRole('link', { name: '내 프로필', exact: true }).click()
  }
})

test('profile reflects independent viewing settings, reflows and passes theme accessibility checks', async ({
  page,
}) => {
  await page.goto('/settings')
  await page.getByRole('button', { name: '음성 모드', exact: true }).click()
  await page.getByRole('button', { name: '안내를 확인했어요' }).click()
  await page
    .getByRole('group', { name: '첫 조작 안내' })
    .getByRole('button', { name: '필요할 때', exact: true })
    .click()
  await page
    .getByRole('button', { name: '아주 크게, 200퍼센트', exact: true })
    .click()
  for (const theme of [
    '기본 밝고 차분하게',
    '밝은 고대비 또렷한 글자와 경계',
    '어두운 고대비 어두운 배경, 밝은 글자',
  ]) {
    await page.goto('/settings')
    await page.getByRole('button', { name: theme }).click()
    await page.goto('/profile')
    await expect(
      page.getByRole('main').getByRole('link', { name: /보기 설정/ }),
    ).toContainText('음성 모드 · 글자 200%')
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations,
    ).toEqual([])
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 960 })
      const layout = await page.evaluate(() => ({
        width: innerWidth,
        scroll: document.documentElement.scrollWidth,
        overflow: [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
          .map((el) => ({
            tag: el.tagName,
            class: el.className,
            right: el.getBoundingClientRect().right,
          })),
      }))
      expect(
        layout.scroll,
        `${theme} ${width}px: ${JSON.stringify(layout)}`,
      ).toBeLessThanOrEqual(layout.width)
    }
  }
})

test('new 3D assets load and agent naming stays consistent', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/home')
  await expect(
    page.getByRole('link', { name: /나의 투자 에이전트/ }),
  ).toBeVisible()
  await page.screenshot({
    path: 'test-results/screenshots/profile-agent-home.png',
    fullPage: true,
  })
  await page
    .getByRole('link', { name: '투자 에이전트', exact: true })
    .last()
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.chat-welcome .three-d--agent')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: '투자 에이전트', exact: true }),
  ).toBeVisible()
  await page.screenshot({
    path: 'test-results/screenshots/agent-welcome.png',
    fullPage: true,
  })
  await page.goto('/notifications')
  await expect(page.locator('.three-d--bell')).toBeVisible()
  await page.screenshot({
    path: 'test-results/screenshots/notifications-bell.png',
    fullPage: true,
  })
  await page.goto('/profile')
  await page.screenshot({
    path: 'test-results/screenshots/profile-mobile.png',
    fullPage: true,
  })
  for (const asset of ['agent', 'profile', 'bell']) {
    const response = await page.request.get(
      `/assets/illustrations/imhear-${asset}-3d.webp`,
    )
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('image/webp')
    expect((await response.body()).byteLength).toBeGreaterThan(1000)
    const decoded = await page.evaluate(async (name) => {
      const image = new Image()
      image.src = `/assets/illustrations/imhear-${name}-3d.webp`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 384
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return {
        width: image.naturalWidth,
        cornerAlpha: context.getImageData(0, 0, 1, 1).data[3],
      }
    }, asset)
    expect(decoded).toEqual({ width: 384, cornerAlpha: 0 })
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({
    path: 'test-results/screenshots/profile-desktop.png',
    fullPage: true,
  })
  expect(errors).toEqual([])
})
