import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import AxeBuilder from '@axe-core/playwright'

async function setup(
  page: Page,
  preferences: Record<string, unknown> = {},
  blocked = false,
) {
  await page.addInitScript(
    ({ preferences, blocked }) => {
      localStorage.setItem('imhear.preferences.v1', JSON.stringify(preferences))
      const state = { spoken: [] as string[], cancelled: 0 }
      class Utterance {
        constructor(public text: string) {}
        onstart: (() => void) | null = null
        onerror: ((event: { error: string }) => void) | null = null
      }
      Object.assign(window, {
        __guidance: state,
        SpeechSynthesisUtterance: Utterance,
      })
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          cancel() {
            state.cancelled++
          },
          speak(utterance: Utterance) {
            state.spoken.push(utterance.text)
            queueMicrotask(() =>
              blocked
                ? utterance.onerror?.({ error: 'not-allowed' })
                : utterance.onstart?.(),
            )
          },
        },
      })
    },
    { preferences, blocked },
  )
}

test('landing offers an automatic spoken guide before choosing a mode', async ({
  page,
}) => {
  await setup(page)
  await page.goto('/')
  const guide = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(guide).toBeVisible()
  await expect(
    guide.getByRole('heading', { name: '조작 도움말', exact: true }),
  ).toBeFocused()
  await expect(guide).toContainText('Shift + Tab')
  await expect(guide).toContainText('스와이프')
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('imhear.preferences.v1')!).mode,
    ),
  ).toBeUndefined()
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as { __guidance: { spoken: string[] } }
        ).__guidance.spoken.join(' '),
      ),
    )
    .toContain('Enter')
  await guide
    .getByRole('button', { name: '음성 안내 중지', exact: true })
    .click()
  await guide.getByRole('button', { name: '안내를 확인했어요' }).click()
  await page.getByRole('link', { name: '음성 모드로 시작' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/setup$/)
  await expect(guide).toBeVisible()
  await guide.getByRole('button', { name: '안내를 확인했어요' }).click()
})

test('voice help can be reopened and restores focus without changing other preferences', async ({
  page,
}) => {
  await setup(page, {
    mode: 'voice',
    theme: 'dark',
    speech: false,
    sound: false,
  })
  await page.goto('/home')
  const guide = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(guide).toBeVisible()
  await page.keyboard.press('Escape')
  const trigger = page.getByRole('button', { name: '조작 도움말', exact: true })
  await trigger.click()
  await guide
    .getByRole('checkbox', { name: '화면읽기를 사용하고 있어요' })
    .check()
  await guide.getByText('음성·탐색 설정', { exact: true }).click()
  await expect(
    guide.getByRole('checkbox', { name: '앱 보조 탐색 사용' }),
  ).toBeDisabled()
  await guide.getByRole('button', { name: '안내를 확인했어요' }).click()
  await expect(trigger).toBeFocused()
  const prefs = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('imhear.preferences.v1')!),
  )
  expect(prefs.theme).toBe('dark')
  expect(prefs.speech).toBe(false)
  expect(prefs.sound).toBe(false)
  expect(prefs.screenReader).toBe(true)
})

test('optional arrow navigation preserves native Enter and form and chart controls', async ({
  page,
}) => {
  await setup(page, {
    mode: 'voice',
    assistedNavigation: true,
    autoHelp: false,
  })
  await page.goto('/home')
  await page.getByRole('link', { name: 'ImHear 홈', exact: true }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('link', { name: '내 프로필', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/profile$/)
  await page.goto('/login')
  const email = page.getByLabel('이메일', { exact: true })
  await email.focus()
  await page.keyboard.press('ArrowDown')
  await expect(email).toBeFocused()
  await page.goto('/stocks/005930')
  const slider = page.getByRole('slider', { name: '선택 봉 탐색' })
  await slider.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(slider).toBeFocused()
  await expect(slider).toHaveValue('22')
})

test('voice mode reads focus names without arrow assistance and never reads password values', async ({
  page,
}) => {
  await setup(page, {
    mode: 'voice',
    autoHelp: false,
    assistedNavigation: false,
  })
  await page.goto('/home')
  await page.getByRole('link', { name: '내 프로필', exact: true }).focus()
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as { __guidance: { spoken: string[] } }
        ).__guidance.spoken.at(-1),
      ),
    )
    .toContain('내 프로필')
  await page.goto('/login')
  await page
    .getByLabel('비밀번호', { exact: true })
    .fill('Private-test-password!')
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as { __guidance: { spoken: string[] } }
        ).__guidance.spoken.at(-1),
      ),
    )
    .toContain('비밀번호')
  expect(
    await page.evaluate(() =>
      (
        window as unknown as { __guidance: { spoken: string[] } }
      ).__guidance.spoken.join(' '),
    ),
  ).not.toContain('Private-test-password!')
})

test('large text mode has an actionable stop button with visible acknowledgement', async ({
  page,
}) => {
  await setup(page, { mode: 'large', autoHelp: false })
  await page.goto('/home')
  const stop = page.getByRole('button', { name: '모든 소리 중지', exact: true })
  await expect(stop).toBeVisible()
  const before = await page.evaluate(
    () =>
      (window as unknown as { __guidance: { cancelled: number } }).__guidance
        .cancelled,
  )
  await stop.click()
  await expect(stop).toContainText('중지했어요')
  await expect(stop).toHaveClass(/is-stopped/)
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __guidance: { cancelled: number } }).__guidance
          .cancelled,
    ),
  ).toBeGreaterThan(before)
})

test('structural focus never narrates the whole private conversation', async ({
  page,
}) => {
  await setup(page, { mode: 'voice', autoHelp: false })
  await page.goto('/agent')
  await page
    .getByRole('textbox', { name: '투자 에이전트에게 질문하기' })
    .fill('비공개 대화 테스트 내용')
  await page.getByRole('button', { name: '질문 보내기' }).click()
  await expect(page.locator('.user-message')).toHaveText(
    '비공개 대화 테스트 내용',
  )
  const count = await page.evaluate(
    () =>
      (window as unknown as { __guidance: { spoken: string[] } }).__guidance
        .spoken.length,
  )
  await page.getByRole('main').focus()
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __guidance: { spoken: string[] } }).__guidance
          .spoken.length,
    ),
  ).toBe(count)
  expect(
    await page.evaluate(() =>
      (
        window as unknown as { __guidance: { spoken: string[] } }
      ).__guidance.spoken.join(' '),
    ),
  ).not.toContain('비공개 대화 테스트 내용')
})

test('initial lazy page loading does not replace focus already chosen in the shell', async ({
  page,
}) => {
  await setup(page, {
    mode: 'voice',
    assistedNavigation: true,
    autoHelp: false,
  })
  let release!: () => void
  const loading = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/src/pages/HomePage.vue', async (route) => {
    await loading
    await route.continue()
  })
  await page.goto('/home')
  // Keep the initial route pending while the user enters the header.
  const releaseTimer = setTimeout(release, 700)
  try {
    const home = page.getByRole('link', { name: 'ImHear 홈', exact: true })
    await home.focus()
    await expect(
      page.getByRole('heading', { name: '내 계좌', exact: true }),
    ).toBeVisible()
    await expect(home).toBeFocused()
  } finally {
    clearTimeout(releaseTimer)
    release()
  }
})

test('optional swipe navigation ignores vertical scrolling and is inactive with a screen reader', async ({
  page,
}) => {
  await setup(page, {
    mode: 'voice',
    assistedNavigation: true,
    autoHelp: false,
  })
  await page.goto('/home')
  const home = page.getByRole('link', { name: 'ImHear 홈', exact: true })
  const profile = page.getByRole('link', { name: '내 프로필', exact: true })
  const zone = page
    .getByRole('region', { name: '스와이프 탐색 영역' })
    .locator('p')
  await home.focus()
  await zone.dispatchEvent('pointerdown', {
    pointerType: 'touch',
    pointerId: 1,
    isPrimary: true,
    clientX: 90,
    clientY: 200,
  })
  await zone.dispatchEvent('pointerup', {
    pointerType: 'touch',
    pointerId: 1,
    isPrimary: true,
    clientX: 190,
    clientY: 200,
  })
  await expect(profile).toBeFocused()
  await zone.dispatchEvent('pointerdown', {
    pointerType: 'touch',
    pointerId: 2,
    isPrimary: true,
    clientX: 100,
    clientY: 200,
  })
  await zone.dispatchEvent('pointerup', {
    pointerType: 'touch',
    pointerId: 2,
    isPrimary: true,
    clientX: 110,
    clientY: 320,
  })
  await expect(profile).toBeFocused()
  await page.getByRole('button', { name: '조작 도움말', exact: true }).click()
  await page
    .getByRole('checkbox', { name: '화면읽기를 사용하고 있어요' })
    .check()
  await page.getByRole('button', { name: '안내를 확인했어요' }).click()
  await expect(
    page.getByRole('region', { name: '스와이프 탐색 영역' }),
  ).toHaveCount(0)
  await home.focus()
  await page.keyboard.press('ArrowDown')
  await expect(home).toBeFocused()
})

test('blocked speech has an explicit retry and help reflows in every theme', async ({
  page,
}) => {
  await setup(page, {}, true)
  await page.goto('/')
  const guide = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(guide).toContainText('자동 음성 안내가 차단')
  await expect(
    guide.getByRole('button', { name: '안내 다시 듣기' }),
  ).toBeEnabled()
  await page.setViewportSize({ width: 320, height: 844 })
  for (const theme of ['default', 'light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
      document.documentElement.style.setProperty('--font-scale', '2')
    }, theme)
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([])
    expect(
      await guide.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    ).toBe(true)
  }
})
