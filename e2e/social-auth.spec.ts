import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('social sign-in is visible on login and signup and never fabricates success', async ({
  page,
}) => {
  const externalRequests: string[] = []
  page.on('request', (request) => {
    if (
      /accounts\.google|kauth\.kakao|oauth2\/authorization/.test(request.url())
    ) {
      externalRequests.push(request.url())
    }
  })
  for (const path of ['/login', '/signup']) {
    await page.goto(path)
    await page
      .getByRole('button', { name: '카카오 로그인', exact: true })
      .click()
    await expect(page.getByRole('status')).toContainText(
      '카카오 로그인 연결을 준비하고 있어요',
    )
    await page
      .getByRole('button', { name: 'Google로 계속하기', exact: true })
      .click()
    await expect(page.getByRole('status')).toContainText(
      'Google 로그인 연결을 준비하고 있어요',
    )
    await expect(page.getByLabel('이메일', { exact: true })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
  }
  expect(externalRequests).toEqual([])
})

test('declining profile consent never renders or sends financial survey answers', async ({
  page,
}) => {
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.method() !== 'GET') writes.push(request.url())
  })
  await page.goto('/signup')
  const consent = page.getByRole('group', { name: '[선택] 투자성향 분석·활용' })
  await expect(consent.getByRole('radio', { checked: true })).toHaveCount(0)
  await consent
    .getByRole('radio', { name: '동의하지 않을게요', exact: true })
    .check()
  await expect(
    page.getByText('투자성향을 묻거나 추정하지 않아요.', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('textbox', { name: /자산|소득|손실|투자 기간/ }),
  ).toHaveCount(0)
  await consent.getByRole('radio', { name: '동의해요', exact: true }).check()
  await expect(
    page.getByText('기능 준비 중으로, 지금은 설문을 받지 않아요.', {
      exact: true,
    }),
  ).toBeVisible()
  await page.reload()
  await expect(consent.getByRole('radio', { checked: true })).toHaveCount(0)
  expect(writes).toEqual([])
})

test('auth UI reflows and remains accessible across themes and text enlargement', async ({
  page,
}) => {
  await page.goto('/signup')
  await page.setViewportSize({ width: 320, height: 844 })
  for (const theme of ['default', 'light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
      document.documentElement.style.setProperty('--font-scale', '2')
    }, theme)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(results.violations).toEqual([])
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBe(true)
    for (const name of ['카카오 로그인', 'Google로 계속하기']) {
      const box = await page
        .getByRole('button', { name, exact: true })
        .boundingBox()
      expect(box?.height).toBeGreaterThanOrEqual(48)
    }
  }
})
