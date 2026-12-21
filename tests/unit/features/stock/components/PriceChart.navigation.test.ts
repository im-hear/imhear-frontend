import { createApp, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import PriceChart from '@/features/stock/components/PriceChart.vue'
import { speak, speechMode } from '@/features/accessibility/stores/audio'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'

it('previous/next interrupts and reads the new bar in the current mode, but not after stop or other speech', async () => {
  const utterances: SpeechSynthesisUtterance[] = []
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  )
  vi.stubGlobal('speechSynthesis', {
    cancel() {},
    speak(u: SpeechSynthesisUtterance) {
      utterances.push(u)
    },
  })
  const pinia = createPinia()
  const { updatePreferences } = usePreferencesStore(pinia)
  updatePreferences({ sound: false })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(PriceChart, {
    stock: { symbol: '005930', name: '삼성전자' },
    sample: true,
    candles: [0, 1, 2].map((i) => ({
      time: `2026-12-11T01:2${i}:00Z`,
      open: 72000,
      high: 72300,
      low: 71900,
      close: 72000 + i * 100,
      volume: 15000,
      status: 'provisional' as const,
    })),
  })
  app.use(pinia)
  app.mount(host)
  const click = async (label: string) => {
    const button = [...host.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === label,
    )
    expect(button).toBeDefined()
    button!.click()
    await nextTick()
  }
  try {
    await click('선택 시점 읽기')
    await click('이전 봉')
    expect(speechMode.value).toBe('brief')
    expect(utterances.at(-1)!.text).toContain('10시 21분')
    expect(utterances.at(-1)!.text).toContain('칠만 이천백 원')
    expect(utterances.at(-1)!.text).not.toContain('거래량')
    await click('상세 읽기')
    await click('다음 봉')
    expect(utterances.at(-1)!.text).toContain('10시 22분')
    expect(utterances.at(-1)!.text).toContain('거래량')
    const count = utterances.length
    await click('소리 중지')
    await click('이전 봉')
    expect(utterances).toHaveLength(count)
    await click('선택 시점 읽기')
    speak('현재가 안내')
    const otherCount = utterances.length
    await click('다음 봉')
    expect(utterances).toHaveLength(otherCount)
  } finally {
    app.unmount()
    host.remove()
    updatePreferences({ sound: true })
    vi.unstubAllGlobals()
  }
})
