import { createApp, nextTick } from 'vue'
import { expect, it, vi } from 'vitest'
import ChartSonification from '@/features/stock/components/ChartSonification.vue'
import {
  playChartSequence,
  stopAudio,
} from '@/features/accessibility/stores/audio'
vi.mock('@/features/accessibility/stores/audio', () => ({
  playChartSequence: vi.fn(),
  stopAudio: vi.fn(),
  speak: vi.fn(),
}))
it('shows the snapshot, emits positions, exposes stop and repeat, and cleans up on unmount', async () => {
  const host = document.createElement('div'),
    position = vi.fn()
  const app = createApp(ChartSonification, {
    candles: [100, 200].map((close, i) => ({
      time: `2026-12-11T01:0${i}:00Z`,
      close,
      open: close,
      high: close,
      low: close,
      volume: 1,
    })),
    sample: true,
    intervalMinutes: 1,
    onPosition: position,
  })
  app.mount(host)
  const button = (name: string) =>
    [...host.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === name,
    )!
  button('구간 소리 듣기').click()
  await nextTick()
  const [notes, intro, callbacks] = vi.mocked(playChartSequence).mock.calls[0]!
  expect(notes).toHaveLength(2)
  expect(intro).toBe('')
  callbacks.onPosition(1)
  await nextTick()
  expect(position).toHaveBeenCalledWith(1)
  expect(host.textContent).toContain('재생 중')
  callbacks.onEnd('complete')
  await nextTick()
  expect(button('다시 듣기')).toBeDefined()
  button('다시 듣기').click()
  await nextTick()
  expect(playChartSequence).toHaveBeenCalledTimes(2)
  app.unmount()
  expect(stopAudio).toHaveBeenCalled()
})
