import type { Page } from '@playwright/test'
import { expect, quoteFixture, test } from './fixtures'

function currentSpeech(page: Page) {
  return page.evaluate(
    () =>
      (window as unknown as { __selectedSpeech: { text: string } | null })
        .__selectedSpeech?.text,
  )
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const voice = new URLSearchParams(location.search).has('voice')
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({
        mode: voice ? 'voice' : 'large',
        autoHelp: false,
        focusSpeech: voice,
      }),
    )
    class Utterance {
      constructor(public text: string) {}
      onend: (() => void) | null = null
    }
    Object.assign(window, { SpeechSynthesisUtterance: Utterance })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel() {
          Object.assign(window, { __selectedSpeech: null })
        },
        speak(u: Utterance) {
          Object.assign(window, { __selectedSpeech: u })
        },
      },
    })
  })
})

test('quote aging preserves detail speech without adding a delay notice', async ({
  page,
}) => {
  await page.clock.install({ time: new Date(quoteFixture().asOf) })
  await page.goto('/stocks/005930?state=fresh')
  const detail = page.getByRole('button', { name: '상세 읽기', exact: true })
  await detail.click()
  const original = await currentSpeech(page)
  expect(original).toContain('거래량')
  expect(original).not.toContain('수신 지연')
  await page.clock.fastForward(32000)
  await expect(
    page.getByTestId('quote-source-time').getByText(/마지막 체결/),
  ).toBeVisible()
  expect(await currentSpeech(page)).toBe(original)
  await detail.click()
  expect(await currentSpeech(page)).not.toContain('수신 지연')
})

test('voice focus preserves chart reading until explicit stop', async ({
  page,
}) => {
  await page.goto('/stocks/005930?voice')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).last()
  await button('상세 읽기').click()
  await button('이전 봉').focus()
  expect(await currentSpeech(page)).toContain('이전 봉')
  await page.evaluate(() =>
    (
      window as unknown as { __selectedSpeech: { onend: () => void } }
    ).__selectedSpeech.onend(),
  )
  await page.keyboard.press('Enter')
  expect(await currentSpeech(page)).toContain('거래량')
  await button('선택 시점 읽기').click()
  await button('다음 봉').click()
  expect(await currentSpeech(page)).toContain('종가')
  expect(await currentSpeech(page)).not.toContain('거래량')
  await button('소리 중지').click()
  await button('이전 봉').click()
  expect(await currentSpeech(page)).toBeUndefined()
})

test('explicit stock audio actions notify without reporting unsupported playback as success', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  await page.getByRole('button', { name: '현재가 읽기', exact: true }).click()
  await expect(page.locator('.page-reader-status')).toContainText('삼성전자')
  await expect(page.locator('.page-reader-status')).toContainText('읽고 있어요')
  await page
    .getByRole('button', { name: '선택 시점 읽기', exact: true })
    .click()
  await expect(page.locator('.page-reader-status')).toContainText('선택한 시점')
  await page
    .getByRole('button', { name: '소리 중지', exact: true })
    .last()
    .click()
  await expect(page.locator('.page-reader-status')).toContainText('중지했어요')
  await page.evaluate(() =>
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: undefined,
    }),
  )
  await page.getByRole('button', { name: '현재가 읽기', exact: true }).click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '지원하지 않아요',
  )
})

test('chart sound and watchlist changes give real local feedback', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  await page
    .getByRole('button', { name: '차트 소리 끄기', exact: true })
    .click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '차트 소리를 껐어요',
  )
  await page
    .getByRole('button', { name: '차트 소리 켜기', exact: true })
    .click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '차트 소리를 켰어요',
  )
  await page
    .getByRole('button', { name: '삼성전자 관심 종목 해제', exact: true })
    .click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '관심 종목에서 해제했어요',
  )
  await expect(
    page.getByRole('button', { name: '삼성전자 관심 종목 추가', exact: true }),
  ).toHaveAttribute('aria-pressed', 'false')
})

test('agent answer reading and manual stop share the audio feedback', async ({
  page,
}) => {
  await page.goto('/agent')
  await page.getByRole('button', { name: /삼성전자 현재가 알려줘/ }).click()
  await page.getByRole('button', { name: '답변 듣기', exact: true }).click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '답변을 읽고 있어요',
  )
  await page.getByRole('button', { name: '음성 중지', exact: true }).click()
  await expect(page.locator('.page-reader-status')).toContainText('중지했어요')
})

test('settings feedback and notification sign-in remain visible at 200%', async ({
  page,
}) => {
  await page.goto('/settings')
  await page
    .getByRole('button', {
      name: '어두운 고대비 어두운 배경, 밝은 글자',
      exact: true,
    })
    .click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '어두운 고대비',
  )
  await page
    .getByRole('button', { name: '아주 크게, 200퍼센트', exact: true })
    .click()
  await expect(page.locator('.page-reader-status')).toContainText('200%')
  await page.goto('/notifications')
  await expect(page.getByRole('link', { name: '로그인하기' })).toHaveAttribute(
    'href',
    '/login',
  )
})

async function notificationSession(page: Page) {
  const session = {
    tokenType: 'Bearer',
    accessToken: 'fixture.payload.signature',
    expiresAt: '2099-01-01T00:00:00Z',
    member: {
      id: '10000000-0000-4000-8000-000000000001',
      email: 'demo@example.test',
      displayName: '회원',
      investmentProfileConsent: false,
    },
  }
  await page.route('**/api/v1/auth/csrf', (r) =>
    r.fulfill({ json: { headerName: 'X-CSRF-TOKEN', token: 'test-csrf' } }),
  )
  await page.route('**/api/v1/auth/refresh', (r) =>
    r.fulfill({ json: session }),
  )
  return session
}

test('push asks only after explicit activation and supports disabling this browser', async ({
  page,
}) => {
  await notificationSession(page)
  const endpoint = 'https://fcm.googleapis.com/fcm/send/mock-token'
  await page.addInitScript((endpoint) => {
    let subscribed = false,
      registered = false
    const subscription = {
      endpoint,
      unsubscribe: async () => {
        subscribed = false
        return true
      },
    }
    const worker = {
      scope: location.origin + '/push/',
      active: {
        state: 'activated',
        scriptURL: location.origin + '/push-worker.js',
      },
      pushManager: {
        getSubscription: async () => (subscribed ? subscription : null),
        subscribe: async () => {
          subscribed = true
          return subscription
        },
      },
    }
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', {
      value: async () => (registered ? worker : undefined),
    })
    Object.defineProperty(navigator.serviceWorker, 'register', {
      value: async () => {
        registered = true
        return worker
      },
    })
    let permission = 'default'
    Object.defineProperty(Notification, 'permission', { get: () => permission })
    Object.defineProperty(Notification, 'requestPermission', {
      value: async () => {
        permission = 'granted'
        return permission
      },
    })
  }, endpoint)
  let enabled = false
  await page.route('**/api/v1/notifications**', async (route) => {
    const req = route.request()
    if (req.url().endsWith('/push/status'))
      return route.fulfill({ json: { subscribed: enabled } })
    if (req.url().endsWith('/push')) {
      if (req.method() === 'GET')
        return route.fulfill({
          json: { enabled: true, publicKey: 'B' + 'A'.repeat(86) },
        })
      expect(req.headers()['x-csrf-token']).toBe('test-csrf')
      expect(req.postDataJSON()).toEqual({ endpoint })
      enabled = req.method() === 'PUT'
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({
      json: {
        unreadCount: 0,
        items: [],
        rules: [],
        tradeAlerts: true,
        newsAlerts: false,
        disclosureAlerts: false,
        watched: [],
      },
    })
  })
  await page.goto('/notifications')
  await page.getByRole('button', { name: '알림 설정 살펴보기' }).click()
  const enable = page.getByRole('button', { name: '푸시 알림 켜기' })
  await expect(enable).toBeVisible()
  expect(await page.evaluate(() => Notification.permission)).toBe('default')
  await enable.click()
  const disable = page.getByRole('button', { name: '푸시 알림 끄기' })
  await expect(disable).toBeVisible()
  expect(enabled).toBe(true)
  await disable.click()
  await expect(enable).toBeVisible()
  expect(enabled).toBe(false)
})

test('notification list, document links and personal settings persist across reloads', async ({
  page,
}) => {
  const session = await notificationSession(page)
  const items = ['NEWS', 'DISCLOSURE', 'ORDER', 'PRICE'].map((kind, index) => ({
    id: '20000000-0000-4000-8000-00000000000' + index,
    kind,
    symbol: '005930',
    originalUrl:
      kind === 'NEWS' ? 'https://news.example.com/articles/123' : null,
    message: '새 알림 ' + index,
    createdAt: '2026-12-22T00:00:00Z',
    read: false,
  }))
  const settings = {
    newsAlerts: false,
    disclosureAlerts: false,
    tradeAlerts: true,
    watched: [],
  }
  const rules: unknown[] = []
  await page.route('**/api/v1/notifications**', async (route) => {
    const request = route.request()
    expect(request.headers().authorization).toBe(
      'Bearer ' + session.accessToken,
    )
    if (request.url().endsWith('/push') && request.method() === 'GET')
      return route.fulfill({ json: { enabled: false, publicKey: null } })
    if (request.method() === 'GET')
      return route.fulfill({
        json: {
          ...settings,
          items,
          rules,
          unreadCount: items.filter((x) => !x.read).length,
        },
      })
    expect(request.headers()['x-csrf-token']).toBe('test-csrf')
    if (request.method() === 'DELETE') rules.pop()
    else if (request.url().endsWith('/rules')) {
      expect(request.postDataJSON()).toEqual({
        symbol: '005930',
        target: 80000,
        direction: 'BELOW',
      })
      rules.push({
        id: '30000000-0000-4000-8000-000000000001',
        ...request.postDataJSON(),
      })
    } else if (request.url().endsWith('/settings'))
      Object.assign(settings, request.postDataJSON())
    else if (request.url().endsWith('/read')) {
      const { id } = request.postDataJSON()
      for (const item of items)
        if (id === null || item.id === id) item.read = true
    } else throw new Error('unexpected notification request')
    await route.fulfill({ status: 204 })
  })
  await page.goto('/notifications')
  const article = 'https://news.example.com/articles/123'
  for (const name of [/새 알림 0/, /기사 원문 보기/]) {
    const link = page.getByRole('link', { name })
    await expect(link).toHaveAttribute('href', article)
    await expect(link).toHaveAttribute('target', '_blank')
  }
  await page
    .context()
    .route(article, (route) => route.fulfill({ body: 'article' }))
  const popup = page.waitForEvent('popup')
  await page.getByRole('link', { name: /새 알림 0/ }).click()
  const tab = await popup
  await expect(tab).toHaveURL(article)
  await tab.close()
  await expect(
    page.getByRole('link', { name: '삼성전자 공시 보기' }),
  ).toHaveAttribute('href', '/news?symbol=005930&type=disclosures')
  await page.getByRole('button', { name: '새 알림 0 읽음 표시' }).click()
  await expect(
    page.getByRole('heading', { name: '안 읽은 알림 3개' }),
  ).toBeVisible()
  await page.getByRole('button', { name: '모두 읽음' }).click()
  await expect(
    page.getByRole('heading', { name: '안 읽은 알림 0개' }),
  ).toBeVisible()
  const markAll = page.getByRole('button', { name: '모두 읽음' })
  await expect(markAll).toBeDisabled()
  await expect(markAll).toHaveCSS('border-top-width', '0px')
  await expect(markAll).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const open = () =>
    page.getByRole('button', { name: '알림 설정', exact: true }).click()
  let release!: () => void
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/v1/quotes/*', async (route) => {
    const code = route.request().url().split('/').at(-1)!
    if (code === '035420') await hold
    await route.fulfill({
      json: quoteFixture(code, code === '000660' ? 'stale' : 'fresh'),
    })
  })
  await open()
  const picker = page.getByRole('combobox', { name: '종목', exact: true })
  const price = page.getByLabel('목표 가격 (원)')
  await expect(price).toHaveValue('72300')
  await expect(picker.locator('img')).toBeVisible()
  await picker.click()
  await page.getByRole('option', { name: /000660/ }).click()
  await expect(price).toHaveValue('185400')
  await expect(page.getByText('마지막 체결가 185,400원')).toBeVisible()
  await picker.click()
  await page.getByRole('option', { name: /035420/ }).click()
  await expect(price).toHaveValue('')
  await price.fill('123456')
  release()
  await expect(page.locator('.quote-hint')).toContainText('현재가')
  await expect(price).toHaveValue('123456')
  await picker.click()
  await page.getByRole('option', { name: /035420/ }).click()
  await expect(price).toHaveValue(quoteFixture('035420').price)
  await picker.click()
  await page.getByRole('option', { name: /005930/ }).click()
  await expect(price).toHaveValue('72300')
  await expect(
    page.getByRole('heading', { name: '이 기기 푸시 알림' }),
  ).toBeVisible()
  const targets = page.getByRole('list', { name: '관심 종목', exact: true })
  await expect(targets.getByText('삼성전자', { exact: true })).toBeVisible()
  await expect(
    targets.locator('img[src="/assets/stocks/005930.png"]'),
  ).toBeVisible()
  await expect(page.getByText(/휴대폰이나 PC에 새 알림/)).toHaveCount(0)
  await expect(page.getByRole('link', { name: '종목 관리' })).toHaveAttribute(
    'href',
    '/watchlist',
  )
  for (const name of ['뉴스 알림', '공시 알림', '모의주문 상태 알림']) {
    const choice = page
      .getByRole('group', { name, exact: true })
      .getByRole('button', { name: name.startsWith('모의') ? '끄기' : '켜기' })
    await choice.click()
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
  }
  expect(settings.watched).toContain('005930')
  await page.getByLabel('목표 가격 (원)').fill('abc')
  const register = page.getByRole('button', { name: '가격 알림 등록' })
  await register.click()
  await expect(page.getByText(/목표 가격은 1원부터/)).toBeVisible()
  await page.getByLabel('목표 가격 (원)').fill('80000')
  await page.getByLabel('알림 조건').selectOption('BELOW')
  await register.click()
  await expect(page.getByText('80,000원 이하')).toBeVisible()
  await page.evaluate(() =>
    localStorage.setItem('imhear.watchlist.v1', '["005380"]'),
  )
  await page.reload()
  await open()
  const sync = page.getByRole('button', { name: '이 기기 목록으로 변경' })
  await expect(
    page.getByRole('list', { name: '현재 알림 대상' }),
  ).toContainText('삼성전자')
  await sync.click()
  await expect(sync).toHaveCount(0)
  expect(settings.watched).toEqual(['005380'])
  await page.getByRole('button', { name: '삭제', exact: true }).click()
  await expect(page.getByText('등록한 가격 알림이 없어요.')).toBeVisible()
})

test('selected time reading separates brief and detail and stays usable on narrow screens', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  const spoken = () =>
    page.evaluate(
      () =>
        (window as unknown as { __selectedSpeech: { text: string } })
          .__selectedSpeech.text,
    )
  const finish = () =>
    page.evaluate(() =>
      (
        window as unknown as { __selectedSpeech: { onend?: () => void } }
      ).__selectedSpeech.onend?.(),
    )
  const brief = page.getByRole('button', {
    name: '선택 시점 읽기',
    exact: true,
  })
  const detail = page.getByRole('button', { name: '상세 읽기', exact: true })
  await brief.click()
  expect(await spoken()).not.toContain('삼성전자')
  expect(await spoken()).not.toContain('거래량')
  await finish()
  await brief.click()
  expect(await spoken()).not.toContain('삼성전자')
  expect(await spoken()).toContain('잠정 종가')
  const before = await spoken()
  await page.getByRole('button', { name: '이전 봉', exact: true }).click()
  expect(await spoken()).not.toBe(before)
  expect(await spoken()).not.toContain('거래량')
  await detail.click()
  expect(await spoken()).toContain('거래량')
  expect(await spoken()).toContain('시가')
  await page.getByRole('button', { name: '다음 봉', exact: true }).click()
  expect(await spoken()).toContain('거래량')
  await page
    .getByRole('button', { name: '소리 중지', exact: true })
    .last()
    .click()
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(brief).toBeVisible()
    await expect(detail).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
})
