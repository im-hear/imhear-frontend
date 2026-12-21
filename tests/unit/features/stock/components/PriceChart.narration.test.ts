import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { expect, it } from 'vitest'
import PriceChart from '@/features/stock/components/PriceChart.vue'

// Exercise real component + audio coordination; only the browser speech engine is replaced.
it('keeps brief reading short after cancellation and failure, and cancels changed data', async () => {
  const { reactive, nextTick } = await import('vue')
  const { vi } = await import('vitest')
  const { speechMode } = await import('@/features/accessibility/stores/audio')
  const utterances: SpeechSynthesisUtterance[] = []
  class Utterance {
    constructor(public text: string) {}
    onend: (() => void) | null = null
    onerror: ((event: { error: string }) => void) | null = null
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  vi.stubGlobal('speechSynthesis', {
    cancel: vi.fn(),
    speak: (u: SpeechSynthesisUtterance) => utterances.push(u),
  })
  const host = document.createElement('div')
  document.body.append(host)
  const props = reactive({
    stock: { symbol: '005930', name: '삼성전자' },
    sample: false,
    intervalMinutes: 1,
    candles: [
      {
        time: '2026-12-11T01:20:00Z',
        open: 72000,
        high: 72300,
        low: 71900,
        close: 72200,
        volume: 15000,
        status: 'provisional' as const,
      },
    ],
  })
  const { h } = await import('vue')
  const app = createApp({ render: () => h(PriceChart, props) })
  app.use(createPinia())
  app.mount(host)
  const click = async (label: string) => {
    const button = [...host.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === label,
    )
    expect(button, label).toBeDefined()
    button!.click()
    await nextTick()
  }
  const finish = async () => {
    utterances.at(-1)!.onend?.(new Event('end') as SpeechSynthesisEvent)
    await nextTick()
  }
  try {
    await click('선택 시점 읽기')
    expect(utterances.at(-1)!.text).not.toContain('삼성전자')
    expect(utterances.at(-1)!.text).not.toContain('거래량')
    await click('소리 중지')
    // A cancelled browser utterance may still emit a late end event.
    await finish()
    await click('선택 시점 읽기')
    expect(utterances.at(-1)!.text).not.toContain('삼성전자')
    await finish()
    await click('선택 시점 읽기')
    expect(utterances.at(-1)!.text).not.toContain('삼성전자')
    expect(utterances.at(-1)!.text).toContain('칠만 이천이백 원')
    await click('상세 읽기')
    expect(utterances.at(-1)!.text).toContain('거래량 일만 오천 주')
    expect(utterances.at(-1)!.text).toContain('시가 칠만 이천 원')
    props.candles = [{ ...props.candles[0]!, close: 72300 }]
    await nextTick()
    expect(speechMode.value).toBe('idle')
    expect(host.querySelector('.selected-candle')?.textContent).toContain(
      '72,300원',
    )
    await click('선택 시점 읽기')
    expect(utterances.at(-1)!.text).toContain('칠만 이천삼백 원')
    props.stock = { symbol: '000660', name: 'SK하이닉스' }
    await nextTick()
    expect(speechMode.value).toBe('idle')
    await click('선택 시점 읽기')
    expect(utterances.at(-1)!.text).not.toContain('SK하이닉스')
    utterances.at(-1)!.onerror?.(
      Object.assign(new Event('error'), {
        error: 'not-allowed',
      }) as SpeechSynthesisErrorEvent,
    )
    await nextTick()
    await click('선택 시점 읽기')
    expect(utterances.at(-1)!.text).not.toContain('SK하이닉스')
    await finish()
    props.intervalMinutes = 60
    await nextTick()
    await click('선택 시점 읽기')
    expect(utterances.at(-1)!.text).not.toContain('60분 구간')
    app.unmount()
    expect(speechMode.value).toBe('idle')
  } finally {
    if (host.hasChildNodes()) app.unmount()
    host.remove()
    vi.unstubAllGlobals()
  }
})
