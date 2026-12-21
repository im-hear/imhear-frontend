import { createPinia, disposePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useToastStore } from '@/stores/toast'

let audio: typeof import('@/features/accessibility/stores/audio')
let apps: Pinia[]
let cleanups: (() => void)[]

beforeEach(async () => {
  vi.resetModules()
  audio = await import('@/features/accessibility/stores/audio')
  apps = []
  cleanups = []
  vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak: vi.fn() })
})

afterEach(() => {
  audio.stopAudio()
  cleanups.forEach((cleanup) => cleanup())
  apps.forEach(disposePinia)
  vi.unstubAllGlobals()
})

function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

function context(...resumes: Promise<void>[]) {
  const resume = vi.fn<() => Promise<void>>()
  resumes.forEach((promise) => resume.mockImplementationOnce(() => promise))
  vi.stubGlobal(
    'AudioContext',
    class {
      resume = resume
    },
  )
  return resume
}

function app() {
  const pinia = createPinia()
  apps.push(pinia)
  const toast = useToastStore(pinia)
  const dispose = audio.bindAudioNotifications(toast.showToast)
  cleanups.push(dispose)
  return { toast, dispose }
}

it('does not deliver an old resume failure to either app or disarm the new app', async () => {
  const old = deferred(),
    current = deferred()
  context(old.promise, current.promise)
  const first = app()
  const previous = audio.enableLiveSound()
  const second = app()
  const active = audio.enableLiveSound()
  current.resolve()
  expect(await active).toBe(true)
  const firstNotice = { ...first.toast.notice },
    secondNotice = { ...second.toast.notice }
  old.reject(new Error('old resume failed'))
  expect(await previous).toBe(false)
  expect(first.toast.notice).toEqual(firstNotice)
  expect(second.toast.notice).toEqual(secondNotice)
  expect(audio.liveSoundArmed.value).toBe(true)
})

it('does not arm a new app when a replaced owners resume succeeds late', async () => {
  const old = deferred()
  context(old.promise)
  app()
  const pending = audio.enableLiveSound()
  app()
  old.resolve()
  expect(await pending).toBe(false)
  expect(audio.liveSoundArmed.value).toBe(false)
})

it('suppresses a resume failure after the user stops audio', async () => {
  const old = deferred()
  context(old.promise)
  const owner = app()
  const pending = audio.enableLiveSound()
  audio.stopAudio()
  const notice = { ...owner.toast.notice }
  old.reject(new Error('stopped resume failed'))
  expect(await pending).toBe(false)
  expect(owner.toast.notice).toEqual(notice)
  expect(audio.liveSoundArmed.value).toBe(false)
})

it('invalidates a pending enable when its owner is disposed without a replacement', async () => {
  const old = deferred()
  context(old.promise)
  const owner = app()
  const pending = audio.enableLiveSound()
  owner.dispose()
  old.resolve()
  expect(await pending).toBe(false)
  expect(audio.liveSoundArmed.value).toBe(false)
  expect(owner.toast.notice.message).toBe('')
})

it('reports a current owner failure through that owners actual Pinia toast', async () => {
  const failure = deferred()
  context(failure.promise)
  const owner = app()
  const pending = audio.enableLiveSound()
  failure.reject(new Error('current resume failed'))
  expect(await pending).toBe(false)
  expect(owner.toast.notice).toMatchObject({
    title: '시세 변화음',
    icon: 'CircleAlert',
    message: '효과음을 시작하지 못했어요. 가격을 글로 확인해주세요.',
    eventId: 1,
  })
})

it('keeps a new binding active when an older binding used the same handler', () => {
  const owner = app()
  const releaseNew = audio.bindAudioNotifications(owner.toast.showToast)
  cleanups.push(releaseNew)
  owner.dispose()
  audio.stopAudioWithFeedback()
  expect(owner.toast.notice.title).toBe('소리 중지')
  expect(owner.toast.notice.eventId).toBe(1)
})

it('does not stop the new owners active sound when an old cleanup runs late', async () => {
  context(Promise.resolve())
  const first = app()
  const second = app()
  expect(await audio.enableLiveSound()).toBe(true)
  first.dispose()
  expect(audio.liveSoundArmed.value).toBe(true)
  audio.stopAudioWithFeedback()
  expect(second.toast.notice.title).toBe('소리 중지')
  expect(first.toast.notice.message).toBe('')
})

it('ignores old speech callbacks after the notification owner changes', () => {
  let utterance: SpeechSynthesisUtterance | undefined
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  )
  vi.stubGlobal('speechSynthesis', {
    cancel: vi.fn(),
    speak: (value: SpeechSynthesisUtterance) => {
      utterance = value
    },
  })
  const first = app()
  const failed = vi.fn(),
    completed = vi.fn()
  audio.speak('첫 앱 안내', {
    title: '첫 앱',
    message: '첫 앱 재생',
    onError: failed,
    onComplete: completed,
  })
  const firstNotice = { ...first.toast.notice }
  const second = app()
  const secondNotice = { ...second.toast.notice },
    message = audio.audioMessage.value
  utterance!.onerror?.({ error: 'not-allowed' } as SpeechSynthesisErrorEvent)
  utterance!.onend?.(new Event('end') as SpeechSynthesisEvent)
  expect(first.toast.notice).toEqual(firstNotice)
  expect(second.toast.notice).toEqual(secondNotice)
  expect(audio.audioMessage.value).toBe(message)
  expect(failed).not.toHaveBeenCalled()
  expect(completed).not.toHaveBeenCalled()
})

it('does not show a failed chart tone in a replacement apps toast', async () => {
  const old = deferred()
  context(old.promise)
  const first = app()
  const pending = audio.playTone(10)
  const second = app()
  const secondNotice = { ...second.toast.notice }
  old.reject(new Error('old chart tone failed'))
  await pending
  expect(first.toast.notice.message).toBe('')
  expect(second.toast.notice).toEqual(secondNotice)
})

it('preserves the replacement apps current narration when old callbacks arrive', () => {
  const utterances: SpeechSynthesisUtterance[] = []
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  )
  vi.stubGlobal('speechSynthesis', {
    cancel: vi.fn(),
    speak: (value: SpeechSynthesisUtterance) => utterances.push(value),
  })
  const first = app()
  const oldFailed = vi.fn(),
    oldCompleted = vi.fn()
  audio.speak('이전 안내', {
    title: '이전 앱',
    message: '이전 재생',
    onError: oldFailed,
    onComplete: oldCompleted,
  })
  const firstNotice = { ...first.toast.notice }
  const second = app()
  audio.speak('새 안내', { title: '현재 앱', message: '현재 재생' })
  const secondNotice = { ...second.toast.notice },
    currentMessage = audio.audioMessage.value
  utterances[0]!.onerror?.({
    error: 'not-allowed',
  } as SpeechSynthesisErrorEvent)
  utterances[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
  first.dispose()
  expect(audio.speechMode.value).toBe('brief')
  expect(audio.audioMessage.value).toBe(currentMessage)
  expect(first.toast.notice).toEqual(firstNotice)
  expect(second.toast.notice).toEqual(secondNotice)
  expect(oldFailed).not.toHaveBeenCalled()
  expect(oldCompleted).not.toHaveBeenCalled()
})

it('keeps replacement narration started reentrantly by the previous completion callback', () => {
  const utterances: SpeechSynthesisUtterance[] = []
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  )
  vi.stubGlobal('speechSynthesis', {
    cancel: vi.fn(),
    speak: (value: SpeechSynthesisUtterance) => utterances.push(value),
  })
  app()
  let replacement: ReturnType<typeof app> | undefined
  audio.speak('이전 안내', {
    title: '이전 앱',
    message: '이전 재생',
    onComplete() {
      replacement = app()
      audio.speak('새 안내', { title: '현재 앱', message: '현재 재생' })
    },
  })
  utterances[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
  expect(utterances).toHaveLength(2)
  expect(audio.speechMode.value).toBe('brief')
  expect(audio.audioMessage.value).toBe('현재 재생')
  expect(replacement?.toast.notice).toMatchObject({
    title: '현재 앱',
    message: '현재 재생',
    eventId: 1,
  })
})

it.each(['error-event', 'synchronous-throw'] as const)(
  'preserves same-owner replacement narration after a reentrant %s callback',
  (failure) => {
    const utterances: SpeechSynthesisUtterance[] = []
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(public text: string) {}
      },
    )
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(),
      speak(value: SpeechSynthesisUtterance) {
        utterances.push(value)
        if (failure === 'synchronous-throw' && value.text === '이전 안내')
          throw new Error('synthetic speech start failure')
      },
    })
    const owner = app()
    const replacement = vi.fn(() =>
      audio.speak('새 안내', { title: '현재 안내', message: '현재 재생' }),
    )
    audio.speak('이전 안내', {
      title: '이전 안내',
      message: '이전 재생',
      onError: replacement,
    })
    if (failure === 'error-event')
      utterances[0]!.onerror?.({
        error: 'not-allowed',
      } as SpeechSynthesisErrorEvent)
    expect(replacement).toHaveBeenCalledOnce()
    expect(utterances).toHaveLength(2)
    expect(audio.speechMode.value).toBe('brief')
    expect(audio.audioMessage.value).toBe('현재 재생')
    expect(owner.toast.notice).toMatchObject({
      title: '현재 안내',
      message: '현재 재생',
      eventId: 2,
    })
  },
)
