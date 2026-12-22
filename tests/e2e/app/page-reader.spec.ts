import { expect, test, type Page } from '@playwright/test'

async function speechFixture(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'voice', autoHelp: false, focusSpeech: true }),
    )
    class Utterance {
      constructor(public text: string) {}
      onend: (() => void) | null = null
      onerror: ((e: { error: string }) => void) | null = null
    }
    const state = {
      spoken: [] as string[],
      current: null as Utterance | null,
      cancelled: 0,
    }
    Object.assign(window, {
      SpeechSynthesisUtterance: Utterance,
      __pageSpeech: state,
    })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel() {
          state.cancelled++
        },
        speak(u: Utterance) {
          state.current = u
          state.spoken.push(u.text)
        },
      },
    })
    window.addEventListener('finish-page-speech', () =>
      state.current?.onend?.(),
    )
  })
}

test('icon actions expose their names visually and through focus speech', async ({
  page,
}) => {
  await speechFixture(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const cases = [
    ['/home', '투자 에이전트'],
    ['/login', '비밀번호 보기'],
    ['/news', '새로고침'],
  ] as const
  for (const [path, name] of cases) {
    await page.goto(path)
    const action = page.getByRole('button', { name, exact: true })
    await action.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(action).toBeFocused()
    await expect(page.locator('.focus-action-hint')).toHaveText(name)
    await expect
      .poll(() =>
        page.evaluate(() =>
          (
            window as Window & { __pageSpeech: { spoken: string[] } }
          ).__pageSpeech.spoken.at(-1),
        ),
      )
      .toContain(name)
  }
})

test('Tab reads the market summary once and arrow navigation reaches the indices', async ({
  page,
}) => {
  await speechFixture(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  const asOf = '2026-12-21T06:30:00Z'
  const rows = ['005930', '000660', '035420', '005380', '035720', '373220'].map(
    (symbol, i) => ({
      symbol,
      asOf,
      price: '72400',
      changeRate: String(3 - i),
      turnover: '10000',
      volume: '10',
      marketCap: '2000000',
    }),
  )
  await page.route('**/api/v1/market/ranking', (r) =>
    r.fulfill({ json: { rows } }),
  )
  await page.route('**/api/v1/market/indices', (r) =>
    r.fulfill({
      json: {
        indices: ['KOSPI', 'KOSDAQ'].map((code) => ({
          code,
          value: '1234.56',
          asOf,
          changeRate: '1',
        })),
      },
    }),
  )
  await page.goto('/home')
  const card = page.locator('.breadth')
  const spoken = () =>
    page.evaluate(
      () =>
        (window as Window & { __pageSpeech: { spoken: string[] } }).__pageSpeech
          .spoken,
    )
  await expect(card).toBeVisible()
  await expect(page.locator('.market-overview')).toContainText('코스피')
  await page.locator('.agent-promo').focus()
  await page.keyboard.press('Tab')
  await expect(card).toBeFocused()
  await expect
    .poll(async () =>
      (await spoken()).filter((s) => s.includes('종목 등락 현황')),
    )
    .toEqual([
      '종목 등락 현황입니다. 실시간 차트 6종목 중 상승 3개, 보합 1개, 하락 2개입니다.',
    ])
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.market-overview')).toBeFocused()
  await expect
    .poll(async () => (await spoken()).at(-1))
    .toMatch(/코스피.*코스닥/)
  await page.keyboard.press('Shift+Tab')
  await expect(card).toBeFocused()
})

test('page reading uses a floating toast that disappears without stopping narration or moving content', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await speechFixture(page)
  await page.goto('/home')
  await page.clock.install()
  const heading = page.locator('#account-connection-title')
  const before = await heading.boundingBox()
  await page
    .getByRole('button', { name: '화면 전체 읽기', exact: true })
    .click()
  const toast = page.locator('.page-reader-status')
  await expect(toast).toBeVisible()
  expect(await toast.evaluate((el) => getComputedStyle(el).position)).toBe(
    'fixed',
  )
  expect((await heading.boundingBox())!.y).toBe(before!.y)
  await page.clock.fastForward(1400)
  await expect(toast).toBeHidden()
  await expect(
    page.getByRole('button', { name: '화면 전체 읽기 중지', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page
    .getByRole('button', { name: '모든 소리 중지', exact: true })
    .click()
  await expect(toast).toContainText('중지했어요')
  await page.getByRole('link', { name: '내 프로필', exact: true }).click()
  await expect(toast).toBeHidden()
})

test('mode changes announce a toast and only the first voice switch opens help', async ({
  page,
}) => {
  await speechFixture(page)
  await page.goto('/home')
  await page.getByRole('button', { name: '큰 글씨 모드', exact: true }).click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '큰 글씨 모드로 변경했어요',
  )
  await page.getByRole('button', { name: '음성 모드', exact: true }).click()
  const help = page.getByRole('dialog', { name: '조작 도움말' })
  await expect(help).toBeVisible()
  await expect(help.locator('.page-reader-status')).toContainText(
    '음성 모드로 변경했어요',
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '큰 글씨 모드', exact: true }).click()
  await page.getByRole('button', { name: '음성 모드', exact: true }).click()
  await expect(help).toHaveCount(0)
})

test('header controls align within each responsive row and equal mode buttons share a row with help', async ({
  page,
}) => {
  await speechFixture(page)
  await page.goto('/home')
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 960 })
    const header = page.getByRole('banner')
    await expect(
      header.getByRole('button', { name: '화면 전체 읽기', exact: true }),
    ).toBeVisible()
    await expect(
      header.getByRole('button', { name: '모든 소리 중지', exact: true }),
    ).toBeVisible()
    await expect(
      page
        .locator('.mode-switch')
        .getByRole('button', { name: '조작 도움말', exact: true }),
    ).toBeVisible()
    const modeButtons = page.locator('.mode-switch button[aria-pressed]')
    const modeBounds = await modeButtons.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { width, top } = button.getBoundingClientRect()
        return { width, top }
      }),
    )
    expect(modeBounds).toHaveLength(2)
    expect(Math.abs(modeBounds[0]!.width - modeBounds[1]!.width)).toBeLessThan(
      1,
    )
    expect(modeBounds[0]!.top).toBe(modeBounds[1]!.top)
    await expect(
      header.getByRole('button', { name: '조작 도움말', exact: true }),
    ).toHaveCount(0)
    await expect(page.locator('.agent-fab')).toBeVisible()
    const sizes = await header.locator('a,button').evaluateAll((controls) =>
      controls.map((control) => ({
        width: control.getBoundingClientRect().width,
        height: control.getBoundingClientRect().height,
      })),
    )
    expect(sizes.every((size) => size.width >= 48 && size.height >= 48)).toBe(
      true,
    )
    for (const caption of [
      '프로필',
      '검색',
      '알림',
      '전체 읽기',
      '소리 중지',
    ]) {
      await expect(header.getByText(caption, { exact: true })).toBeVisible()
    }
    const centers = await header.evaluate((element) =>
      Array.from(element.querySelectorAll('a,button')).map((control) => {
        const bounds = control.getBoundingClientRect()
        return bounds.top + bounds.height / 2
      }),
    )
    const rows =
      width < 768 ? [centers.slice(0, -2), centers.slice(-2)] : [centers]
    for (const row of rows)
      expect(Math.max(...row) - Math.min(...row)).toBeLessThan(2)
    if (width < 768)
      expect(
        Math.min(...rows[1]!) - Math.max(...rows[0]!),
      ).toBeGreaterThanOrEqual(48)
    if (width === 390)
      expect(
        await header.evaluate(
          (element) => element.scrollWidth <= element.clientWidth,
        ),
      ).toBe(true)
    if (width === 320) {
      const stop = header.getByRole('button', {
        name: '모든 소리 중지',
        exact: true,
      })
      await stop.focus()
      await expect(stop).toBeInViewport()
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true)
  }
})

test('mode buttons keep equal widths at 200 percent text size on home and settings', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', fontScale: 2, speech: false }),
    )
  })
  for (const route of ['/home', '/settings']) {
    await page.goto(route)
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 960 })
      const control = page.getByRole('group', { name: '이용 모드' })
      await expect(control.locator('button')).toHaveCount(3)
      const bounds = await control.locator('button').evaluateAll((buttons) =>
        buttons.map((button) => {
          const { width, top, right } = button.getBoundingClientRect()
          return { width, top, right }
        }),
      )
      expect(bounds).toHaveLength(3)
      expect(Math.abs(bounds[0]!.width - bounds[1]!.width)).toBeLessThan(1)
      if (width < 530) {
        expect(bounds[0]!.width).toBeGreaterThan(width * 0.65)
        expect(bounds[1]!.top).toBeGreaterThanOrEqual(bounds[0]!.top + 48)
        expect(bounds[2]!.top).toBeGreaterThanOrEqual(bounds[1]!.top + 48)
      } else {
        expect(bounds[0]!.top).toBe(bounds[1]!.top)
        expect(bounds[1]!.top).toBe(bounds[2]!.top)
      }
      expect(bounds[2]!.width).toBeGreaterThanOrEqual(48)
      expect(bounds[2]!.right).toBeLessThanOrEqual(width)
    }
  }
})

test('reads a full recovery snapshot through the last line without reading entered credentials', async ({
  page,
}) => {
  await speechFixture(page)
  await page.route('**/api/v1/auth/passkeys/flow', (route) =>
    route.fulfill({
      json: {
        purpose: 'RECOVER',
        email: 'private@example.test',
        alreadyRegistered: true,
        verificationId: 'A'.repeat(43),
      },
    }),
  )
  await page.goto('/recover/passkey')
  await page.getByLabel('복구 코드', { exact: true }).fill('PrivatePassword!')
  await page
    .getByRole('button', { name: '화면 전체 읽기', exact: true })
    .click()
  for (let i = 0; i < 80; i++) {
    if (
      (await page
        .getByRole('button', { name: '화면 전체 읽기 중지', exact: true })
        .count()) === 0
    )
      break
    await page.evaluate(() =>
      window.dispatchEvent(new Event('finish-page-speech')),
    )
  }
  const text = await page.evaluate(() =>
    (
      window as unknown as { __pageSpeech: { spoken: string[] } }
    ).__pageSpeech.spoken.join(' '),
  )
  expect(text).toContain('간편인증 복구')
  expect(text).toContain('로그인 없이 둘러보기')
  expect(text).not.toContain('PrivatePassword!')
  expect(text).not.toContain('private@example.test')
  await expect(
    page.getByRole('button', { name: '화면 전체 읽기', exact: true }),
  ).toHaveAttribute('aria-pressed', 'false')
})

test('active reading keeps its stop icon distinguishable in all themes', async ({
  page,
}) => {
  await speechFixture(page)
  await page.setViewportSize({ width: 320, height: 960 })
  await page.goto('/home')
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--font-scale', '2')
    document.documentElement.dataset.largeText = 'true'
  })
  await page
    .getByRole('button', { name: '화면 전체 읽기', exact: true })
    .click()
  for (const theme of ['default', 'light', 'dark']) {
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
    }, theme)
    const contrast = await page
      .locator('.page-reader-button')
      .evaluate((button) => {
        const style = getComputedStyle(button)
        function luminance(color: string) {
          const channels = color
            .match(/[\d.]+/g)!
            .slice(0, 3)
            .map(Number)
            .map((value) => {
              const channel = value / 255
              return channel <= 0.04045
                ? channel / 12.92
                : ((channel + 0.055) / 1.055) ** 2.4
            })
          return (
            channels[0]! * 0.2126 +
            channels[1]! * 0.7152 +
            channels[2]! * 0.0722
          )
        }
        const foreground = luminance(style.color),
          background = luminance(style.backgroundColor)
        return (
          (Math.max(foreground, background) + 0.05) /
          (Math.min(foreground, background) + 0.05)
        )
      })
    expect(contrast, theme).toBeGreaterThanOrEqual(3)
    const bounds = await page.locator('.page-reader-button').boundingBox()
    expect(bounds!.width).toBeGreaterThanOrEqual(48)
    expect(bounds!.height).toBeGreaterThanOrEqual(48)
    expect(
      await page
        .getByRole('banner')
        .evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
})

test('focus does not interrupt full reading, and stop and navigation discard later completion events', async ({
  page,
}) => {
  await speechFixture(page)
  await page.goto('/home')
  await page
    .getByRole('button', { name: '화면 전체 읽기', exact: true })
    .click()
  await page.getByRole('link', { name: '내 프로필', exact: true }).focus()
  await expect(
    page.getByRole('button', { name: '화면 전체 읽기 중지', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page
    .getByRole('button', { name: '모든 소리 중지', exact: true })
    .click()
  const before = await page.evaluate(
    () =>
      (window as unknown as { __pageSpeech: { spoken: string[] } }).__pageSpeech
        .spoken.length,
  )
  await page.evaluate(() =>
    window.dispatchEvent(new Event('finish-page-speech')),
  )
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __pageSpeech: { spoken: string[] } })
          .__pageSpeech.spoken.length,
    ),
  ).toBe(before)
  await page
    .getByRole('button', { name: '화면 전체 읽기', exact: true })
    .click()
  await page.getByRole('link', { name: '내 프로필', exact: true }).click()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(
    page.getByRole('button', { name: '화면 전체 읽기', exact: true }),
  ).toHaveAttribute('aria-pressed', 'false')
})

test('reader toggle, blocked audio and missing speech support all return to an actionable idle state', async ({
  page,
}) => {
  await speechFixture(page)
  await page.goto('/home')
  await page.clock.install()
  const start = page.getByRole('button', {
    name: '화면 전체 읽기',
    exact: true,
  })
  await start.click()
  await page
    .getByRole('button', { name: '화면 전체 읽기 중지', exact: true })
    .click()
  await expect(start).toHaveAttribute('aria-pressed', 'false')
  await start.click()
  await page.evaluate(() => {
    const speech = (
      window as unknown as {
        __pageSpeech: {
          current: { onerror: (event: { error: string }) => void }
        }
      }
    ).__pageSpeech
    speech.current.onerror({ error: 'not-allowed' })
  })
  await expect(start).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.page-reader-status')).toContainText('차단됐어요')
  const before = await page.evaluate(
    () =>
      (window as unknown as { __pageSpeech: { spoken: string[] } }).__pageSpeech
        .spoken.length,
  )
  await page.evaluate(() =>
    window.dispatchEvent(new Event('finish-page-speech')),
  )
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __pageSpeech: { spoken: string[] } })
          .__pageSpeech.spoken.length,
    ),
  ).toBe(before)
  await page.evaluate(() =>
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: undefined,
    }),
  )
  await start.click()
  await expect(start).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.page-reader-status')).toContainText(
    '지원하지 않아요',
  )
  await page.clock.fastForward(1400)
  await expect(page.locator('.page-reader-status')).toBeHidden()
  await start.click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '지원하지 않아요',
  )
})
