import { afterEach, expect, it, vi } from 'vitest'
import { scheduleTones } from '@/utils/toneSequence'
afterEach(() => vi.useRealTimers())
function audio() {
  const param = () => ({
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  })
  const gain = { gain: param(), connect: vi.fn(), disconnect: vi.fn() }
  const tone = {
    frequency: param(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    onended: null,
    type: 'sine',
  }
  tone.connect.mockReturnValue(gain)
  const context = {
    currentTime: 0,
    destination: {},
    createOscillator: () => tone,
    createGain: () => gain,
  }
  return { context, tone, gain }
}
it('schedules bounded tones on audio time, reports position and clears every resource on cancel', () => {
  vi.useFakeTimers()
  const a = audio(),
    position = vi.fn(),
    done = vi.fn()
  const stop = scheduleTones(
    a.context as unknown as AudioContext,
    [
      { frequency: 220, index: 0, gapBefore: false },
      { frequency: 880, index: 3, gapBefore: true },
    ],
    position,
    done,
  )
  expect(a.tone.start).toHaveBeenCalledTimes(1)
  a.context.currentTime = 0.26
  vi.advanceTimersByTime(25)
  expect(position).toHaveBeenLastCalledWith(3)
  stop()
  stop()
  expect(a.tone.disconnect).toHaveBeenCalledTimes(1)
  expect(a.gain.disconnect).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
  expect(done).not.toHaveBeenCalled()
})
it('completion is based on the audio clock, not elapsed wall time', () => {
  vi.useFakeTimers()
  const a = audio(),
    done = vi.fn()
  scheduleTones(
    a.context as unknown as AudioContext,
    [{ frequency: 440, index: 0, gapBefore: false }],
    vi.fn(),
    done,
  )
  vi.advanceTimersByTime(500)
  expect(done).not.toHaveBeenCalled()
  a.context.currentTime = 1
  vi.advanceTimersByTime(25)
  expect(done).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it('repeated starts/stops do not retain scheduled nodes or position timers', () => {
  vi.useFakeTimers()
  for (let i = 0; i < 100; i++) {
    const a = audio()
    const stop = scheduleTones(
      a.context as unknown as AudioContext,
      [{ frequency: 440, index: 0, gapBefore: false }],
      vi.fn(),
      vi.fn(),
    )
    stop()
    expect(a.tone.disconnect).toHaveBeenCalledOnce()
    expect(a.gain.disconnect).toHaveBeenCalledOnce()
  }
  expect(vi.getTimerCount()).toBe(0)
})
