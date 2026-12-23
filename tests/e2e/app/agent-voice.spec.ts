import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function mockRecognition(page: Page) {
  await page.route('**/api/v1/quotes/005930', (route) =>
    route.fulfill({
      json: {
        schemaVersion: 1,
        dataset: 'live-paper',
        symbol: '005930',
        price: '190900',
        currency: 'KRW',
        asOf: null,
        chartAsOf: null,
        receivedAt: '2026-12-06T08:00:00Z',
        eventId: 'a'.repeat(64),
        source: 'kis-rest-price',
        status: 'unverified',
        coverage: 'unknown',
        sample: false,
        maxAgeSeconds: 30,
        policyVersion: 'provisional-v1',
        previousClose: null,
      },
    }),
  )
  await page.addInitScript(() => {
    type Result = {
      0: { transcript: string }
      length: number
      isFinal: boolean
    }
    let active: () => RecognitionFixture
    const stats = { stopCalls: 0 }
    class RecognitionFixture {
      lang = ''
      continuous = false
      interimResults = false
      onresult: ((event: { results: Result[] }) => void) | null = null
      onerror: ((event: { error: string }) => void) | null = null
      onend: (() => void) | null = null
      onspeechend: (() => void) | null = null
      start() {
        active = () => this
      }
      abort() {}
      stop() {
        stats.stopCalls++
      }
    }
    window.addEventListener('voice-test', (event) => {
      const detail = (event as CustomEvent).detail as {
        text?: string
        error?: string
        interim?: boolean
        speechEnd?: boolean
      }
      if (detail.speechEnd) active().onspeechend?.()
      else if (detail.error) active().onerror?.({ error: detail.error })
      else if (detail.text !== undefined)
        active().onresult?.({
          results: [
            {
              0: { transcript: detail.text },
              length: 1,
              isFinal: !detail.interim,
            },
          ],
        })
      else active().onend?.()
    })
    Object.assign(window, {
      SpeechRecognition: RecognitionFixture,
      __voiceStats: stats,
    })
  })
}

async function speech(
  page: Page,
  detail: {
    text?: string
    error?: string
    interim?: boolean
    speechEnd?: boolean
  } = {},
) {
  await page.evaluate(
    (value) =>
      window.dispatchEvent(new CustomEvent('voice-test', { detail: value })),
    detail,
  )
}

test('recommended keywords submit their question directly from the conversation', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.route('**/api/v1/quotes/005930', (route) =>
    route.fulfill({
      json: {
        schemaVersion: 1,
        dataset: 'live-paper',
        symbol: '005930',
        price: '190900',
        currency: 'KRW',
        asOf: null,
        receivedAt: '2026-12-06T08:00:00Z',
        eventId: 'a'.repeat(64),
        source: 'kis-rest-price',
        status: 'unverified',
        coverage: 'unknown',
        sample: false,
        maxAgeSeconds: 30,
        policyVersion: 'provisional-v1',
        previousClose: null,
      },
    }),
  )
  await page.goto('/agent')
  const input = page.getByRole('textbox', {
    name: '투자 에이전트에게 질문하기',
  })
  await input.fill('삼성전자 현재가')
  await page.getByRole('button', { name: '질문 보내기' }).click()
  const suggestions = page.getByRole('group', { name: '추천 키워드' })
  await expect(suggestions).not.toContainText('추천 키워드')
  const chip = suggestions.getByRole('button', { name: '뉴스·공시' })
  await chip.click()
  await expect(input).toHaveValue('')
  await expect(page.locator('.user-message')).toHaveCount(2)
  await expect(page.locator('.user-message').last()).toContainText(
    '삼성전자 뉴스와 공시 알려줘',
  )
  await expect(
    page.getByRole('link', { name: '삼성전자 공시 보기' }),
  ).toHaveAttribute('href', '/news?symbol=005930&type=disclosures')
})

test('recommended keywords retain spacing and touch targets in a narrow enlarged view', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.route('**/api/v1/auth/csrf', (route) =>
    route.fulfill({ json: { headerName: 'X-CSRF-TOKEN', token: 'test-csrf' } }),
  )
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED' } }),
  )
  await page.setViewportSize({ width: 320, height: 760 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({
        mode: 'large',
        theme: 'dark',
        fontScale: 2,
        autoHelp: false,
      }),
    ),
  )
  await page.goto('/agent')
  await page
    .getByRole('textbox', { name: '투자 에이전트에게 질문하기' })
    .fill('삼성전자 현재가')
  await page.getByRole('button', { name: '질문 보내기' }).click()
  const suggestions = page.getByRole('group', { name: '추천 키워드' })
  await expect(suggestions).toBeVisible()
  const bounds = (await suggestions.boundingBox())!
  const card = (await page.locator('.tool-card').boundingBox())!
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320)
  expect(bounds.y - card.y - card.height).toBeGreaterThanOrEqual(16)
  for (const chip of await suggestions.getByRole('button').all()) {
    const target = (await chip.boundingBox())!
    expect(target.width).toBeGreaterThanOrEqual(48)
    expect(target.height).toBeGreaterThanOrEqual(48)
    expect(target.x + target.width).toBeLessThanOrEqual(bounds.x + bounds.width)
  }
})

test('spoken words appear live and a final result populates the composer and searches without an end event', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.goto('/agent?voice=1')
  await expect(page.getByRole('dialog')).toContainText('듣고 있어요')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('듣고 있어요')
  await speech(page, { text: '삼성전자 현재', interim: true })
  await expect(
    dialog.getByRole('textbox', { name: '인식 중인 질문' }),
  ).toHaveValue('삼성전자 현재')
  await expect(page.locator('.user-message')).toHaveCount(0)
  await speech(page, { speechEnd: true })
  await expect(dialog).toContainText('말씀을 정리하고 있어요')
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __voiceStats: { stopCalls: number } })
          .__voiceStats.stopCalls,
    ),
  ).toBe(0)
  await speech(page, { text: '삼성전자 현재가 알려줘' })
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.user-message')).toHaveText(
    '삼성전자 현재가 알려줘',
  )
  await speech(page)
  await speech(page, { text: '중복 전송 금지' })
  await expect(page.locator('.user-message')).toHaveCount(1)
  await expect(
    page.getByRole('textbox', { name: '투자 에이전트에게 질문하기' }),
  ).toHaveValue('')
})

test('floating agent activation immediately listens and submits the final speech once', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.addInitScript(() =>
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'voice', focusSpeech: true, autoHelp: false }),
    ),
  )
  await page.goto('/home')
  await page.locator('.agent-fab').click()
  const dialog = page.getByRole('dialog', { name: '음성 에이전트' })
  await expect(
    dialog.getByRole('heading', { name: '듣고 있어요', exact: true }),
  ).toBeVisible()
  await expect(dialog.getByRole('button', { name: '말하기 시작' })).toHaveCount(
    0,
  )
  await dialog.getByRole('button', { name: '듣기 중지' }).focus()
  await expect(
    dialog.getByRole('heading', { name: '듣고 있어요', exact: true }),
  ).toBeVisible()
  await speech(page, { text: '삼성전자 현재가 알려줘' })
  await expect(page.locator('.user-message')).toHaveCount(1)
  await speech(page)
  await speech(page)
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.user-message')).toHaveCount(1)
  await expect(page.locator('.user-message')).toHaveText(
    '삼성전자 현재가 알려줘',
  )
})

test('a pause and a finalized fragment do not submit before the next phrase', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.goto('/agent?voice=1')
  await expect(page.getByRole('dialog')).toContainText('듣고 있어요')
  await page.clock.install()
  await speech(page, { text: '삼성전자' })
  await speech(page, { speechEnd: true })
  await page.clock.fastForward(850)
  await expect(page.locator('.user-message')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeVisible()
  await speech(page, { text: '삼성전자 2주를 모의 매수', interim: true })
  await page.clock.fastForward(1200)
  await expect(page.locator('.user-message')).toHaveCount(0)
  await speech(page, { text: '삼성전자 2주를 모의 매수' })
  await page.clock.fastForward(1801)
  await expect(page.locator('.user-message')).toHaveText(
    '삼성전자 2주를 모의 매수',
  )
})

test('finalizing speech can still be cancelled without sending late results', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.goto('/agent?voice=1')
  await expect(page.getByRole('dialog')).toContainText('듣고 있어요')
  await speech(page, { text: '취소할 질문', interim: true })
  await speech(page, { speechEnd: true })
  await page.getByRole('button', { name: '검색 취소', exact: true }).click()
  await speech(page, { text: '취소한 뒤 늦게 확정된 질문' })
  await speech(page)
  await expect(page.locator('.user-message')).toHaveCount(0)
  await page.getByRole('textbox', { name: '질문 직접 입력' }).fill('삼성전자')
  await page.getByRole('button', { name: '이 질문으로 검색' }).click()
  await expect(page.locator('.user-message')).toHaveText('삼성전자')
})

test.describe('touch voice search', () => {
  test.use({ hasTouch: true })

  test('three touches start the central microphone and recognition ends with one automatic question', async ({
    page,
  }) => {
    await mockRecognition(page)
    await page.goto('/agent')
    const surface = page.getByRole('heading', { name: '무엇이 궁금하세요?' })
    await surface.tap()
    await surface.tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await surface.tap()
    const dialog = page.getByRole('dialog')
    await expect(
      dialog.getByRole('heading', { name: '듣고 있어요' }),
    ).toBeVisible()
    const mic = await dialog.locator('.three-d--mic').boundingBox()
    expect(Math.abs(mic!.x + mic!.width / 2 - 195)).toBeLessThan(3)
    await page.screenshot({
      path: 'test-results/screenshots/agent-voice-listening.png',
    })
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations,
    ).toEqual([])
    await speech(page, { text: '삼성전자 현재가 알려줘' })
    await expect(page.locator('.user-message')).toHaveCount(1)
    await speech(page)
    await speech(page)
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.user-message')).toHaveText(
      '삼성전자 현재가 알려줘',
    )
    await expect(page.locator('.answer-text')).toContainText('190,900')
    await page.screenshot({
      path: 'test-results/screenshots/agent-voice-result.png',
      fullPage: true,
    })
  })

  test('input touches and scrolling do not trigger voice; the gesture can be disabled independently', async ({
    page,
  }) => {
    await mockRecognition(page)
    await page.goto('/agent')
    const input = page.getByRole('textbox', {
      name: '투자 에이전트에게 질문하기',
    })
    for (let i = 0; i < 3; i++) await input.tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const surface = page.locator('.chat-welcome h2')
    for (let i = 0; i < 3; i++) {
      await surface.dispatchEvent('pointerdown', {
        pointerType: 'touch',
        pointerId: 1,
        isPrimary: true,
        clientX: 30,
        clientY: 100,
      })
      await surface.dispatchEvent('pointermove', {
        pointerType: 'touch',
        pointerId: 1,
        isPrimary: true,
        clientX: 30,
        clientY: 150,
      })
      await surface.dispatchEvent('pointerup', {
        pointerType: 'touch',
        pointerId: 1,
        isPrimary: true,
        clientX: 30,
        clientY: 150,
      })
    }
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.goto('/settings')
    await page.getByRole('switch', { name: '세 번 터치로 음성 호출' }).click()
    await page.reload()
    await expect(
      page.getByRole('switch', { name: '세 번 터치로 음성 호출' }),
    ).toHaveAttribute('aria-checked', 'false')
    await page.goto('/agent')
    for (let i = 0; i < 3; i++) await surface.tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: '음성 대화', exact: true }).click()
    await expect(
      page.getByRole('heading', { name: '듣고 있어요' }),
    ).toBeVisible()
  })
})

test('closing recognition discards later events and unsupported browsers offer direct input', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.goto('/agent')
  await page.getByRole('button', { name: '음성 대화', exact: true }).click()
  await speech(page, { text: '닫은 질문', interim: true })
  await page.keyboard.press('Escape')
  await speech(page, { text: '닫힌 뒤 늦은 확정 결과' })
  await speech(page)
  await expect(page.locator('.user-message')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: '음성 대화', exact: true }),
  ).toBeFocused()
  await page.evaluate(() =>
    Object.assign(window, {
      SpeechRecognition: undefined,
      webkitSpeechRecognition: undefined,
    }),
  )
  await page.getByRole('button', { name: '음성 대화', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('음성 인식을 지원하지 않아요')
  await dialog.getByRole('textbox', { name: '질문 직접 입력' }).fill('삼성전자')
  await dialog.getByRole('button', { name: '이 질문으로 검색' }).click()
  await expect(page.locator('.user-message')).toHaveText('삼성전자')
})

test('empty, interim and failed recognition never submit, and retry submits a fresh result', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.goto('/agent')
  await page.getByRole('button', { name: '음성 대화', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await speech(page, { text: '아직 확정되지 않은 말', interim: true })
  await speech(page)
  await expect(dialog).toBeVisible()
  await expect(page.locator('.user-message')).toHaveCount(0)
  await dialog.getByRole('button', { name: '말하기 시작', exact: true }).click()
  await speech(page, { text: '   ' })
  await speech(page)
  await expect(page.locator('.user-message')).toHaveCount(0)
  await dialog.getByRole('button', { name: '말하기 시작', exact: true }).click()
  await speech(page, { text: '전송하면 안 되는 이전 결과', interim: true })
  await speech(page, { error: 'not-allowed' })
  await speech(page)
  await expect(dialog).toContainText('마이크 권한이 허용되지 않았어요')
  await expect(page.locator('.user-message')).toHaveCount(0)
  await dialog.getByRole('button', { name: '다시 말하기', exact: true }).click()
  await speech(page, { text: '삼성전자 뉴스' })
  await speech(page)
  await expect(page.locator('.user-message')).toHaveText('삼성전자 뉴스')
})

test('cancelled recognition does not submit late results and manual input remains available', async ({
  page,
}) => {
  await mockRecognition(page)
  await page.goto('/agent')
  await page.getByRole('button', { name: '음성 대화', exact: true }).click()
  await page.getByRole('button', { name: '듣기 중지' }).click()
  await speech(page, { text: '취소한 질문' })
  await speech(page)
  await expect(page.locator('.user-message')).toHaveCount(0)
  await page
    .getByRole('textbox', { name: '질문 직접 입력' })
    .fill('삼성전자 모의 매수하기')
  await page.getByRole('button', { name: '이 질문으로 검색' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.user-message')).toHaveText(
    '삼성전자 모의 매수하기',
  )
  await expect(page.locator('.answer-text')).toContainText(
    '주문을 실행하지 않았어요',
  )
  await expect(
    page.getByRole('link', { name: '주문 초안 살펴보기' }),
  ).toBeVisible()
})

test('a spoken month question requests authenticated analysis and exposes the answer for TTS', async ({
  page,
}) => {
  await authenticatedSpeech(page)
  const text = '최근 한 달 동안 주가 흐름은 어때?'
  let calls = 0
  await page.route('**/api/v1/agent/market/analysis', (route) => {
    const req = route.request()
    expect(req.postDataJSON()).toEqual({ symbol: '005930', query: text })
    expect(req.headers().authorization).toBe('Bearer fixture.payload.signature')
    expect(req.headers()['x-csrf-token']).toBe('mock-csrf')
    calls++
    return route.fulfill({
      json: {
        symbol: '005930',
        status: 'SUCCESS',
        answer: '최근 30일 종가 기준 2% 상승입니다.',
        horizon: 'recent',
        sourceRef: 'live-paper:005930:DAY:2026-11-10:2026-12-09',
        asOf: '2026-12-09T12:00:00Z',
      },
    })
  })
  await page.goto('/agent?voice=1')
  await expect(page.getByRole('dialog')).toContainText('듣고 있어요')
  await speech(page, { text })
  await expect(page.locator('.answer-text')).toContainText('최근 30일')
  await expect(page.locator('.tool-card')).toContainText('일봉')
  await expect(page.getByRole('button', { name: '답변 듣기' })).toBeVisible()
  expect(calls).toBe(1)
  await page.screenshot({
    path: 'test-results/screenshots/agent-period.png',
    fullPage: true,
  })
})

async function authenticatedSpeech(page: Page) {
  await mockRecognition(page)
  await page.route('**/api/v1/auth/csrf', (route) =>
    route.fulfill({ json: { headerName: 'X-CSRF-TOKEN', token: 'mock-csrf' } }),
  )
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      json: {
        tokenType: 'Bearer',
        accessToken: 'fixture.payload.signature',
        expiresAt: '2099-01-01T00:00:00Z',
        member: {
          id: '10000000-0000-4000-8000-000000000001',
          email: 'member@example.com',
          displayName: '회원',
          investmentProfileConsent: false,
        },
      },
    }),
  )
}

test('voice news summary uses selected symbol and exposes attributed links and speech', async ({
  page,
}) => {
  await authenticatedSpeech(page)
  const text = '최근 공시 요약해 줘'
  const url = 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261222000001'
  await page.route('**/api/v1/agent/questions', (route) => {
    expect(route.request().postDataJSON()).toEqual({
      query: text,
      symbol: '005930',
    })
    return route.fulfill({
      json: {
        route: { intent: 'NEWS', symbol: '005930' },
        news: {
          symbol: '005930',
          status: 'SUCCESS',
          result: {
            claims: [
              {
                claim: '배당 관련 언급이 있어요.',
                evidence: [
                  {
                    documentId: 'dart:20261222000001',
                    source: 'opendart',
                    publishedDate: '2026-12-22',
                    url,
                  },
                ],
              },
            ],
            risks: [],
            uncertainties: [],
          },
        },
      },
    })
  })
  await page.goto('/agent?voice=1')
  await expect(page.getByRole('dialog')).toContainText('듣고 있어요')
  await speech(page, { text })
  await expect(page.locator('.answer-text')).toContainText('배당')
  await expect(page.getByRole('link', { name: /DART/ })).toHaveAttribute(
    'href',
    url,
  )
  await expect(page.getByRole('button', { name: '답변 듣기' })).toBeVisible()
  await page.screenshot({
    path: 'test-results/screenshots/agent-news.png',
    fullPage: true,
  })
})
