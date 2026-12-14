import { ref } from 'vue'
import { splitPageNarration } from '../domain/pageNarration'
import { showToast } from './toast'

export const audioMessage = ref('')
export const speechMode = ref<'idle' | 'brief' | 'page'>('idle')
export const pageReadMessage = ref('')
export const pageReadEvent = ref(0)
export const liveSoundArmed = ref(false)
let context: AudioContext | undefined
let oscillator: OscillatorNode | undefined
let sequence = 0
let interruptedReading: number | undefined
let stopRecognition: (() => void) | undefined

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
  stopAudio()
  showToast('음성 안내와 효과음, 진행 중인 음성 인식을 중지했어요.', {
    title: '소리 중지',
    icon: 'Check',
  })
}
export function readPage(blocks: string[]) {
  startSpeech(splitPageNarration(blocks), 'page')
}
function startSpeech(
  chunks: string[],
  mode: 'brief' | 'page',
  feedback?: SpeechFeedback,
) {
  const trigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  stopAudio()
  const report = (message: string) => {
    audioMessage.value = message
    if (mode === 'page') {
      pageReadMessage.value = message
      pageReadEvent.value++
    } else if (feedback)
      showToast(message, { title: feedback.title, icon: 'Volume2', trigger })
  }
  if (
    !window.speechSynthesis ||
    typeof SpeechSynthesisUtterance !== 'function'
  ) {
    report(
      '이 브라우저는 음성 안내를 지원하지 않아요. 화면의 글로 확인해주세요.',
    )
    return
  }
  if (!chunks.length) {
    report('현재 화면에 읽을 내용이 없어요.')
    return
  }
  const current = sequence
  speechMode.value = mode
  report(
    mode === 'page'
      ? '화면 전체를 읽고 있어요. 다시 누르면 중지해요.'
      : (feedback?.message ?? '읽고 있어요.'),
  )
  function play(index: number) {
    if (current !== sequence) return
    const text = chunks[index]
    if (text === undefined) {
      feedback?.onComplete?.()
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
        if (finished || current !== sequence) return
        finished = true
        play(index + 1)
      }
      utterance.onerror = (event) => {
        if (finished || current !== sequence) return
        finished = true
        speechMode.value = 'idle'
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
      finished = true
      speechMode.value = 'idle'
      report(
        '음성을 시작하지 못했어요. 글로 확인하거나 다시 듣기를 눌러주세요.',
      )
    }
  }
  play(0)
}
export async function enableLiveSound() {
  stopAudio()
  const current = sequence
  try {
    context ??= new AudioContext()
    await context.resume()
    if (current !== sequence) return false
    liveSoundArmed.value = true
    return true
  } catch {
    showToast('효과음을 시작하지 못했어요. 가격을 글로 확인해주세요.', {
      title: '시세 변화음',
      icon: 'CircleAlert',
    })
    return false
  }
}
export async function playTone(change: number, live = false) {
  if (change === 0) return
  if (live) {
    if (
      !liveSoundArmed.value ||
      speechMode.value !== 'idle' ||
      stopRecognition ||
      document.visibilityState !== 'visible'
    )
      return
    stopPlayback()
  } else stopAudio()
  if (!('AudioContext' in window)) {
    audioMessage.value =
      '효과음이 지원되지 않아요. 선택한 가격을 글로 확인해주세요.'
    showToast(audioMessage.value, { title: '차트 소리', icon: 'CircleAlert' })
    return
  }
  const current = sequence
  try {
    context ??= new AudioContext()
    await context.resume()
    if (sequence !== current) return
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
    if (current !== sequence) return
    liveSoundArmed.value = false
    audioMessage.value = '효과음을 시작하지 못했어요. 가격을 글로 확인해주세요.'
    showToast(audioMessage.value, { title: '차트 소리', icon: 'CircleAlert' })
  }
}
