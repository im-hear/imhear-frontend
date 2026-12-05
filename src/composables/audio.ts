import { ref } from 'vue'
import { splitPageNarration } from '../domain/pageNarration'

export const audioMessage = ref('')
export const speechMode = ref<'idle' | 'brief' | 'page'>('idle')
export const pageReadMessage = ref('')
export const pageReadEvent = ref(0)
let context: AudioContext | undefined
let oscillator: OscillatorNode | undefined
let sequence = 0
let stopRecognition: (() => void) | undefined

export function registerRecognitionStop(stop?: () => void) {
  stopRecognition = stop
}
export function stopAudio() {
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
export function speak(text: string) {
  startSpeech([text], 'brief')
}
export function readPage(blocks: string[]) {
  startSpeech(splitPageNarration(blocks), 'page')
}
function startSpeech(chunks: string[], mode: 'brief' | 'page') {
  stopAudio()
  const report = (message: string) => {
    audioMessage.value = message
    if (mode === 'page') {
      pageReadMessage.value = message
      pageReadEvent.value++
    }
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
      : '읽고 있어요.',
  )
  function play(index: number) {
    if (current !== sequence) return
    const text = chunks[index]
    if (text === undefined) {
      speechMode.value = 'idle'
      report(
        mode === 'page'
          ? '화면 전체 읽기를 마쳤어요.'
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
export async function playTone(change: number) {
  if (change === 0) return
  stopAudio()
  if (!('AudioContext' in window)) {
    audioMessage.value =
      '효과음이 지원되지 않아요. 선택한 가격을 글로 확인해주세요.'
    return
  }
  try {
    context ??= new AudioContext()
    const current = sequence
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
    audioMessage.value = '효과음을 시작하지 못했어요. 가격을 글로 확인해주세요.'
  }
}
