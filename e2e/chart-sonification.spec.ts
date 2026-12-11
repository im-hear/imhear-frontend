import { expect, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, focusSpeech: false }),
    )
    class Utterance {
      constructor(public text: string) {}
      onend: (() => void) | null = null
    }
    Object.assign(window, { SpeechSynthesisUtterance: Utterance })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel() {},
        speak(u: Utterance) {
          Object.assign(window, { __rangeSpeech: u })
        },
      },
    })
  })
})
test('range intro, audio-clock position, stop/replay and unsupported interval', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  const region = page.getByRole('region', { name: '구간 소리 재생' })
  await region
    .getByRole('button', { name: '구간 소리 듣기', exact: true })
    .click()
  await expect(region).toContainText('구간 안내 중')
  await page.evaluate(() => {
    const w = window as unknown as {
      __rangeSpeech: { text: string; onend: () => void }
    }
    if (!w.__rangeSpeech.text.includes('상대 가격'))
      throw new Error('missing interpretation')
    w.__rangeSpeech.onend()
  })
  await expect(region).toContainText('재생 중')
  await expect(region).toContainText('재생 위치:')
  await region
    .getByRole('button', { name: '구간 소리 중지', exact: true })
    .click()
  await expect(region).toContainText('재생을 중지')
  await region.getByRole('button', { name: '다시 듣기', exact: true }).click()
  await expect(region).toContainText('구간 안내 중')
  await page.getByRole('button', { name: '1주', exact: true }).click()
  await expect(region).toContainText('1분봉 차트에서만')
  await expect(
    region.getByRole('button', { name: '구간 소리 듣기', exact: true }),
  ).toBeDisabled()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
})
test('another read cancels introduction; late completion does not restart it', async ({
  page,
}) => {
  await page.goto('/stocks/005930')
  const region = page.getByRole('region', { name: '구간 소리 재생' })
  await region
    .getByRole('button', { name: '구간 소리 듣기', exact: true })
    .click()
  await page.evaluate(() =>
    Object.assign(window, {
      __oldRangeSpeech: (window as unknown as { __rangeSpeech: unknown })
        .__rangeSpeech,
    }),
  )
  await page.getByRole('button', { name: '현재가 읽기', exact: true }).click()
  await expect(region).toContainText('재생을 중지')
  await page.evaluate(() =>
    (
      window as unknown as { __oldRangeSpeech: { onend: () => void } }
    ).__oldRangeSpeech.onend(),
  )
  await expect(region).not.toContainText('가격 흐름 재생 중')
  await expect(
    region.getByRole('button', { name: '다시 듣기', exact: true }),
  ).toBeEnabled()
})
