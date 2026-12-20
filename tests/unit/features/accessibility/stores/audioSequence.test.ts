import { afterEach, expect, it, vi } from 'vitest'
import {
  playChartSequence,
  rangePlaybackActive,
  speak,
  stopAudio,
} from '@/features/accessibility/stores/audio'
import { scheduleTones } from '@/utils/toneSequence'
vi.mock('@/utils/toneSequence', () => ({
  scheduleTones: vi.fn(() => vi.fn()),
}))
afterEach(() => {
  stopAudio()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  vi.useRealTimers()
})
function setup(resume = Promise.resolve()) {
  const utterances: SpeechSynthesisUtterance[] = []
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  )
  vi.stubGlobal('speechSynthesis', {
    cancel: vi.fn(),
    speak: (u: SpeechSynthesisUtterance) => utterances.push(u),
  })
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      resume = () => resume
      addEventListener() {}
      removeEventListener() {}
    },
  )
  return utterances
}
const notes = [{ frequency: 440, index: 0, gapBefore: false }]
it('waits for narration completion and suppresses late completion after stop', async () => {
  const utterances = setup(),
    end = vi.fn()
  playChartSequence(notes, '구간 안내', { onPosition: vi.fn(), onEnd: end })
  expect(rangePlaybackActive.value).toBe(true)
  await Promise.resolve()
  expect(scheduleTones).not.toHaveBeenCalled()
  stopAudio()
  utterances[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
  await Promise.resolve()
  expect(scheduleTones).not.toHaveBeenCalled()
  expect(end).toHaveBeenCalledWith('stopped')
  expect(rangePlaybackActive.value).toBe(false)
})
it('starts only after intro and another speech cancels scheduled sound', async () => {
  const utterances = setup(),
    end = vi.fn()
  playChartSequence(notes, '구간 안내', { onPosition: vi.fn(), onEnd: end })
  utterances[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
  await Promise.resolve()
  await Promise.resolve()
  expect(scheduleTones).toHaveBeenCalledOnce()
  const cancel = vi.mocked(scheduleTones).mock.results[0]!.value
  speak('현재가')
  expect(cancel).toHaveBeenCalledOnce()
  expect(end).toHaveBeenCalledWith('stopped')
})
it('TTS failure releases the snapshot without starting tones', () => {
  const utterances = setup(),
    end = vi.fn()
  playChartSequence(notes, '구간 안내', { onPosition: vi.fn(), onEnd: end })
  utterances[0]!.onerror?.({
    error: 'not-allowed',
  } as SpeechSynthesisErrorEvent)
  expect(rangePlaybackActive.value).toBe(false)
  expect(end).toHaveBeenCalledWith('failed')
  expect(scheduleTones).not.toHaveBeenCalled()
})

it('stops an unfinished introduction at its deadline and removes pending work', () => {
  vi.useFakeTimers()
  setup()
  const end = vi.fn()
  playChartSequence(notes, '구간 안내', { onPosition: vi.fn(), onEnd: end })
  vi.advanceTimersByTime(60000)
  expect(end).toHaveBeenCalledWith('failed')
  expect(rangePlaybackActive.value).toBe(false)
  expect(scheduleTones).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})
it('leaving the foreground cancels playback and ignores late speech completion', async () => {
  const utterances = setup(),
    end = vi.fn()
  playChartSequence(notes, '구간 안내', { onPosition: vi.fn(), onEnd: end })
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
  utterances[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
  await Promise.resolve()
  expect(end).toHaveBeenCalledWith('stopped')
  expect(scheduleTones).not.toHaveBeenCalled()
  visibility.mockRestore()
})

it('plays tones directly without a speech engine or a TTS completion event', async () => {
  setup()
  vi.stubGlobal('speechSynthesis', undefined)
  const end = vi.fn()
  playChartSequence(notes, '', { onPosition: vi.fn(), onEnd: end })
  await Promise.resolve()
  await Promise.resolve()
  expect(scheduleTones).toHaveBeenCalledOnce()
  expect(rangePlaybackActive.value).toBe(true)
  expect(end).not.toHaveBeenCalled()
})
