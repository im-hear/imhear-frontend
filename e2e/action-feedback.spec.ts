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

test('quote aging preserves detail speech and updates the next reading', async ({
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
    page.getByRole('heading', { name: '시세 업데이트가 지연되고 있어요' }),
  ).toBeVisible()
  expect(await currentSpeech(page)).toBe(original)
  await detail.click()
  expect(await currentSpeech(page)).toContain('수신 지연')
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

test('settings feedback is transient while notification validation stays inline', async ({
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
  await page.getByRole('button', { name: '알림 설정', exact: true }).click()
  await page.getByLabel('목표 가격 (원)').fill('abc')
  await page
    .getByRole('button', { name: '설정 내용 확인', exact: true })
    .click()
  await expect(
    page.getByText('목표 가격을 양의 정수로 입력해주세요.', { exact: true }),
  ).toBeVisible()
  await page.getByLabel('목표 가격 (원)').fill('80000')
  await page
    .getByRole('button', { name: '설정 내용 확인', exact: true })
    .click()
  await expect(page.locator('.page-reader-status')).toContainText(
    '저장하지 않았어요',
  )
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
