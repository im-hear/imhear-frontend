import { ref } from 'vue'
import { splitPageNarration } from '@/features/accessibility/utils/pageNarration'
import type { ToastOptions } from '@/stores/toast'
import { scheduleTones, type ToneStep } from '@/utils/toneSequence'

export const audioMessage = ref('')
export const speechMode = ref<'idle' | 'brief' | 'page'>('idle')
export const pageReadMessage = ref('')
export const pageReadEvent = ref(0)
export const liveSoundArmed = ref(false)
// Owned by the single app audio controller; cleared on stop, failure and completion.
export const rangePlaybackActive = ref(false)
let stopRange: (() => void) | undefined
let context: AudioContext | undefined
let oscillator: OscillatorNode | undefined
let sequence = 0
let interruptedReading: number | undefined
let stopRecognition: (() => void) | undefined
type NotificationBinding = {
  handler: (message: string, options?: ToastOptions) => void
}
let notificationBinding: NotificationBinding | undefined

// The browser has one audio controller; its notifications bind to the owning app.
export function bindAudioNotifications(
  handler: (message: string, options?: ToastOptions) => void,
) {
  const binding = { handler }
  notificationBinding = binding
  stopAudio()
  return () => {
    if (notificationBinding !== binding) return
    notificationBinding = undefined
    stopAudio()
  }
}
function captureNotifications() {
  const binding = notificationBinding
  const isCurrent = () => notificationBinding === binding
  return {
    isCurrent,
    showToast(message: string, options?: ToastOptions) {
      if (isCurrent()) binding?.handler(message, options)
    },
  }
}

export function registerRecognitionStop(stop?: () => void) {
  stopRecognition = stop
}
export function stopAudio() {
  liveSoundArmed.value = false
  stopPlayback()
}
function stopPlayback() {
  interruptedReading = undefined
  sequence++
  stopRange?.()
  if (speechMode.value === 'page') {
    pageReadMessage.value = '화면 전체 읽기를 중지했어요.'
    pageReadEvent.value++
  }
  speechMode.value = 'idle'
  window.speechSynthesis?.cancel()
  if (oscillator) {
    try {
      oscillator.stop()
    } catch {
      /* Already ended. */
    }
    oscillator = undefined
  }
  stopRecognition?.()
  audioMessage.value = '음성 재생을 중지했어요.'
}
type SpeechFeedback = {
  title: string
  message: string
  onComplete?: () => void
  onError?: () => void
}
export function speak(text: string, feedback?: SpeechFeedback) {
  startSpeech([text], 'brief', feedback)
  const started = sequence
  return () =>
    (started === sequence && speechMode.value === 'brief') ||
    started === interruptedReading
}
// 버튼 이름을 듣고 나서도 이전 읽기 방식으로 이동할 수 있게 한다.
// 사용자가 중지하거나 다른 콘텐츠를 재생하면 stopPlayback에서 해제한다.
export function speakNavigationLabel(text: string) {
  const reading =
    interruptedReading ?? (speechMode.value === 'brief' ? sequence : undefined)
  speak(text)
  interruptedReading = reading
}
export function stopAudioWithFeedback() {
  const notifications = captureNotifications()
  stopAudio()
  notifications.showToast(
    '음성 안내와 효과음, 진행 중인 음성 인식을 중지했어요.',
    {
      title: '소리 중지',
      icon: 'Check',
    },
  )
}
export function readPage(blocks: string[]) {
  startSpeech(splitPageNarration(blocks), 'page')
}
function startSpeech(
  chunks: string[],
  mode: 'brief' | 'page',
  feedback?: SpeechFeedback,
  keepPlayback = false,
) {
  const notifications = captureNotifications()
  const trigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  if (!keepPlayback) stopAudio()
  const current = sequence
  const active = () => current === sequence && notifications.isCurrent()
  if (!active()) return
  const report = (message: string) => {
    if (!active()) return
    audioMessage.value = message
    if (mode === 'page') {
      pageReadMessage.value = message
      pageReadEvent.value++
    } else if (feedback)
      notifications.showToast(message, {
        title: feedback.title,
        icon: 'Volume2',
        trigger,
      })
  }
  if (
    !window.speechSynthesis ||
    typeof SpeechSynthesisUtterance !== 'function'
  ) {
    feedback?.onError?.()
    report(
      '이 브라우저는 음성 안내를 지원하지 않아요. 화면의 글로 확인해주세요.',
    )
    return
  }
  if (!chunks.length) {
    feedback?.onError?.()
    report('현재 화면에 읽을 내용이 없어요.')
    return
  }
  speechMode.value = mode
  report(
    mode === 'page'
      ? '화면 전체를 읽고 있어요. 다시 누르면 중지해요.'
      : (feedback?.message ?? '읽고 있어요.'),
  )
  function play(index: number) {
    if (!active()) return
    const text = chunks[index]
    if (text === undefined) {
      feedback?.onComplete?.()
      if (!active()) return
      speechMode.value = 'idle'
      report(
        mode === 'page'
          ? '화면 전체 읽기를 마쳤어요.'
          : feedback
            ? `${feedback.title} 안내를 마쳤어요.`
            : '음성 안내를 마쳤어요.',
      )
      return
    }
    let finished = false
    try {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'ko-KR'
      utterance.rate = 0.95
      utterance.onend = () => {
        if (finished || !active()) return
        finished = true
        play(index + 1)
      }
      utterance.onerror = (event) => {
        if (finished || !active()) return
        finished = true
        speechMode.value = 'idle'
        feedback?.onError?.()
        report(
          event.error === 'not-allowed'
            ? mode === 'page'
              ? '음성 재생이 차단됐어요. 화면 전체 읽기 버튼을 다시 눌러주세요.'
              : '자동 음성 안내가 차단됐어요. 안내 다시 듣기 버튼을 눌러주세요.'
            : '음성을 재생하지 못했어요. 글로 확인하거나 다시 듣기를 눌러주세요.',
        )
      }
      window.speechSynthesis.speak(utterance)
    } catch {
      if (!active()) return
      finished = true
      speechMode.value = 'idle'
      feedback?.onError?.()
      report(
        '음성을 시작하지 못했어요. 글로 확인하거나 다시 듣기를 눌러주세요.',
      )
    }
  }
  play(0)
}
export async function enableLiveSound() {
  const notifications = captureNotifications()
  stopAudio()
  const current = sequence
  const active = () => current === sequence && notifications.isCurrent()
  if (!active()) return false
  try {
    context ??= new AudioContext()
    await context.resume()
    if (!active()) return false
    liveSoundArmed.value = true
    return true
  } catch {
    if (!active()) return false
    notifications.showToast(
      '효과음을 시작하지 못했어요. 가격을 글로 확인해주세요.',
      {
        title: '시세 변화음',
        icon: 'CircleAlert',
      },
    )
    return false
  }
}
export async function playTone(change: number, live = false) {
  if (change === 0) return
  const notifications = captureNotifications()
  if (live) {
    if (
      !liveSoundArmed.value ||
      rangePlaybackActive.value ||
      speechMode.value !== 'idle' ||
      stopRecognition ||
      document.visibilityState !== 'visible'
    )
      return
    stopPlayback()
  } else stopAudio()
  const current = sequence
  const active = () => current === sequence && notifications.isCurrent()
  if (!active()) return
  if (!('AudioContext' in window)) {
    audioMessage.value =
      '효과음이 지원되지 않아요. 선택한 가격을 글로 확인해주세요.'
    notifications.showToast(audioMessage.value, {
      title: '차트 소리',
      icon: 'CircleAlert',
    })
    return
  }
  try {
    context ??= new AudioContext()
    await context.resume()
    if (!active()) return
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.type = 'sine'
    tone.frequency.value = change > 0 ? 660 : 330
    gain.gain.setValueAtTime(0.035, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.18)
    tone.connect(gain).connect(context.destination)
    oscillator = tone
    tone.start()
    tone.stop(context.currentTime + 0.2)
    tone.onended = () => {
      tone.disconnect()
      gain.disconnect()
      if (oscillator === tone) oscillator = undefined
    }
  } catch {
    if (!active()) return
    liveSoundArmed.value = false
    audioMessage.value = '효과음을 시작하지 못했어요. 가격을 글로 확인해주세요.'
    notifications.showToast(audioMessage.value, {
      title: '차트 소리',
      icon: 'CircleAlert',
    })
  }
}

export function playChartSequence(
  notes: readonly ToneStep[],
  introduction: string,
  callbacks: {
    onPosition: (index: number) => void
    onEnd: (result: 'complete' | 'stopped' | 'failed') => void
  },
) {
  stopAudio()
  const current = sequence
  let finished = false
  let stopTones: (() => void) | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  const finish = (result: 'complete' | 'stopped' | 'failed') => {
    if (finished) return
    finished = true
    clearTimeout(deadline)
    stopTones?.()
    document.removeEventListener('visibilitychange', hidden)
    context?.removeEventListener('statechange', interrupted)
    stopRange = undefined
    rangePlaybackActive.value = false
    if (result === 'failed') {
      sequence++
      window.speechSynthesis?.cancel()
      speechMode.value = 'idle'
    }
    callbacks.onEnd(result)
  }
  const hidden = () => {
    if (document.visibilityState !== 'visible') stopAudio()
  }
  const interrupted = () => {
    if (context?.state !== 'running') finish('failed')
  }
  rangePlaybackActive.value = true
  stopRange = () => finish('stopped')
  document.addEventListener('visibilitychange', hidden)
  deadline = setTimeout(() => finish('failed'), 60000)
  try {
    // Resume inside the button gesture, before waiting for spoken introduction.
    context ??= new AudioContext()
    const ready = context.resume().then(
      () => true,
      () => {
        finish('failed')
        return false
      },
    )
    const beginTones = () => {
      void ready.then((ok) => {
        if (!ok || finished || current !== sequence) return
        try {
          if (context!.state !== 'running') {
            finish('failed')
            return
          }
          context!.addEventListener('statechange', interrupted)
          stopTones = scheduleTones(context!, notes, callbacks.onPosition, () =>
            finish('complete'),
          )
          clearTimeout(deadline)
          deadline = setTimeout(() => finish('failed'), 15000)
        } catch {
          finish('failed')
        }
      })
    }
    if (!introduction.trim()) {
      beginTones()
      return
    }
    startSpeech(
      [introduction],
      'brief',
      {
        title: '구간 소리',
        message: '구간과 데이터 상태를 안내한 뒤 소리를 재생해요.',
        onError: () => finish('failed'),
        onComplete: () => {
          beginTones()
        },
      },
      true,
    )
  } catch {
    finish('failed')
  }
}
