import { ref } from 'vue'

export const audioMessage = ref('')
let context: AudioContext | undefined
let oscillator: OscillatorNode | undefined
let sequence = 0
let stopRecognition: (() => void) | undefined

export function registerRecognitionStop(stop?: () => void) {
  stopRecognition = stop
}
export function stopAudio() {
  sequence++
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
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
  stopAudio()
  if (!('speechSynthesis' in window)) {
    audioMessage.value =
      '이 브라우저는 음성 안내를 지원하지 않아요. 화면의 글로 확인해주세요.'
    return
  }
  const utterance = new SpeechSynthesisUtterance(text)
  const current = sequence
  utterance.lang = 'ko-KR'
  utterance.rate = 0.95
  audioMessage.value = '읽고 있어요.'
  utterance.onend = () => {
    if (current === sequence) audioMessage.value = '음성 안내를 마쳤어요.'
  }
  utterance.onerror = (event) => {
    if (current !== sequence) return
    audioMessage.value =
      event.error === 'not-allowed'
        ? '자동 음성 안내가 차단됐어요. 안내 다시 듣기 버튼을 눌러주세요.'
        : '음성을 재생하지 못했어요. 글로 확인하거나 다시 듣기를 눌러주세요.'
  }
  try {
    window.speechSynthesis.speak(utterance)
  } catch {
    audioMessage.value =
      '음성을 시작하지 못했어요. 글로 확인하거나 다시 듣기를 눌러주세요.'
  }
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
