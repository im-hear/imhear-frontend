import { test, expect } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({
        mode: 'voice',
        voiceHelpSeen: true,
        screenReader: false,
        focusSpeech: false,
        tripleTap: true,
      }),
    )
    const stats = { started: 0 }
    class Recognition {
      start() {
        stats.started++
      }
      abort() {}
      stop() {}
    }
    Object.assign(window, {
      SpeechRecognition: Recognition,
      __shortcutVoice: stats,
    })
  })
})

test('voice keyboard shortcut opens the microphone from another page and reopens it on the agent page', async ({
  page,
}) => {
  await page.goto('/home')
  await page.locator('#account-connection-title').focus()
  await page.keyboard.press('a')
  await expect(page).toHaveURL(/\/agent\?voice=1$/)
  await expect(
    page.getByRole('heading', { name: '듣고 있어요', exact: true }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await page
    .getByRole('heading', { name: '투자 에이전트', exact: true })
    .focus()
  await page.keyboard.press('a')
  await expect(
    page.getByRole('heading', { name: '듣고 있어요', exact: true }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __shortcutVoice: { started: number } })
          .__shortcutVoice.started,
    ),
  ).toBe(2)
})

test('shortcut leaves text entry and open dialogs alone', async ({ page }) => {
  await page.goto('/signup')
  await page.getByLabel('이메일', { exact: true }).focus()
  await page.keyboard.press('a')
  await expect(page).toHaveURL(/\/signup$/)
  await page.goto('/home')
  await page.getByRole('button', { name: '조작 도움말', exact: true }).click()
  await page.keyboard.press('a')
  await expect(page.getByRole('dialog', { name: '조작 도움말' })).toBeVisible()
  await expect(page).toHaveURL(/\/home$/)
})

test('A shortcut can be disabled and yields to screen reading and large-text mode', async ({
  page,
}) => {
  await page.goto('/settings')
  const shortcut = page.getByRole('group', { name: 'A 키로 에이전트 호출' })
  await shortcut.getByRole('button', { name: '끄기', exact: true }).click()
  await page.getByRole('heading', { name: '보기 설정', exact: true }).focus()
  await page.keyboard.press('a')
  await expect(page).toHaveURL(/\/settings$/)
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('imhear.preferences.v1')!)
          .agentShortcut,
    ),
  ).toBe(false)
  await shortcut.getByRole('button', { name: '켜기', exact: true }).click()
  await page
    .getByRole('group', { name: '안내 방식' })
    .getByRole('button', { name: '화면읽기', exact: true })
    .click()
  await page.getByRole('heading', { name: '보기 설정', exact: true }).focus()
  await page.keyboard.press('a')
  await expect(page).toHaveURL(/\/settings$/)
  await page.getByRole('button', { name: '큰 글씨 모드', exact: true }).click()
  await page.getByRole('heading', { name: '보기 설정', exact: true }).focus()
  await page.keyboard.press('a')
  await expect(page).toHaveURL(/\/settings$/)
})

test('three blank-area touches invoke the agent outside the agent page', async ({
  page,
}) => {
  await page.goto('/home')
  const blank = page.locator('#account-connection-title')
  for (let i = 0; i < 3; i++) {
    await blank.dispatchEvent('pointerdown', {
      pointerType: 'touch',
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 200,
    })
    await blank.dispatchEvent('pointerup', {
      pointerType: 'touch',
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 200,
    })
  }
  await expect(page).toHaveURL(/\/agent\?voice=1$/)
  await expect(
    page.getByRole('heading', { name: '듣고 있어요', exact: true }),
  ).toBeVisible()
})

test('account is an open card and decorative 3D positions match in both modes', async ({
  page,
}) => {
  // Compare settled layouts rather than two different page-entry animation frames.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/home')
  await expect(page.locator('.account-card')).toContainText(
    '키움 공유 모의계좌',
  )
  await page.goto('/assets')
  await expect(page.locator('.account-card')).toBeVisible()
  await expect(page.locator('.account-card details')).toHaveCount(0)
  await expect(page.locator('.account-card')).toContainText('모의계좌 · 미연결')
  await page.goto('/agent')
  await expect(page.locator('.chat-welcome .three-d--agent')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const voice = await page
    .locator('.chat-welcome .three-d--agent')
    .boundingBox()
  await page.goto('/settings')
  await page.getByRole('button', { name: '큰 글씨 모드', exact: true }).click()
  await page
    .getByRole('navigation', { name: '하단 메뉴' })
    .getByRole('link', { name: '홈', exact: true })
    .click()
  await page.locator('.agent-promo').click()
  await page.evaluate(() => document.fonts.ready)
  const large = await page
    .locator('.chat-welcome .three-d--agent')
    .boundingBox()
  expect(voice!.width).toBe(large!.width)
  expect(voice!.x).toBeCloseTo(large!.x, 0)
  expect(voice!.y).toBeCloseTo(large!.y, 0)
})
