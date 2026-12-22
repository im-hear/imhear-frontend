import { expect, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    )
    class Utterance {
      constructor(public text: string) {}
    }
    Object.assign(window, {
      SpeechSynthesisUtterance: Utterance,
      __speechCount: 0,
    })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel() {},
        speak(u: Utterance) {
          const w = window as unknown as {
            __speechCount: number
            __lastSpeech: string
          }
          w.__speechCount++
          w.__lastSpeech = u.text
        },
      },
    })
  })
})
test('plays real Web Audio immediately without TTS, stops/replays and switches to weekly five-minute audio', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  const region = page.getByRole('region', { name: '구간 소리 재생' })
  await region
    .getByRole('button', { name: '구간 소리 듣기', exact: true })
    .click()
  await expect(region).toContainText('가격 흐름 재생 중')
  await expect(region).toContainText('재생 위치:')
  expect(
    await page.evaluate(
      () => (window as unknown as { __speechCount: number }).__speechCount,
    ),
  ).toBe(0)
  await region
    .getByRole('button', { name: '구간 소리 중지', exact: true })
    .click()
  await expect(region).toContainText('재생을 중지')
  await region.getByRole('button', { name: '다시 듣기', exact: true }).click()
  await expect(region).toContainText('가격 흐름 재생 중')
  await page.getByRole('button', { name: '1주', exact: true }).click()
  await expect(page.getByText(/최근 7일 · 5분 간격/)).toBeVisible()
  await expect(
    region.getByRole('button', { name: '구간 소리 듣기', exact: true }),
  ).toBeEnabled()
  await region
    .getByRole('button', { name: '구간 소리 듣기', exact: true })
    .click()
  await expect(region).toContainText('가격 흐름 재생 중')
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
})
test('description is optional and cancels tones before speaking', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  const region = page.getByRole('region', { name: '구간 소리 재생' })
  await region
    .getByRole('button', { name: '구간 소리 듣기', exact: true })
    .click()
  await expect(region).toContainText('가격 흐름 재생 중')
  await region.locator('summary').click()
  await region
    .getByRole('button', { name: '구간 설명 읽기', exact: true })
    .click()
  await expect(region).toContainText('재생을 중지')
  expect(
    await page.evaluate(
      () => (window as unknown as { __lastSpeech: string }).__lastSpeech,
    ),
  ).toContain('상대 가격')
  await expect(
    region.getByRole('button', { name: '다시 듣기', exact: true }),
  ).toBeEnabled()
})
