<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import BaseDialog from './BaseDialog.vue'
import ThreeDIcon from './ThreeDIcon.vue'
import AppIcon from './AppIcon.vue'
import { stopAudio, registerRecognitionStop } from '../composables/audio'
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  abort(): void
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>
      }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionConstructor = new () => Recognition
const emit = defineEmits<{ close: []; transcript: [text: string] }>()
const transcript = ref('')
const state = ref<'ready' | 'listening' | 'done' | 'error'>('ready')
const message = ref('말하기를 시작하면 마이크 사용 권한을 확인해요.')
let recognition: Recognition | undefined
let generation = 0
function stop() {
  generation++
  const previous = recognition
  recognition = undefined
  if (previous) {
    previous.onresult = null
    previous.onerror = null
    previous.onend = null
    previous.abort()
  }
  if (state.value === 'listening') state.value = 'ready'
}
function stopListening() {
  stop()
  message.value = '음성 인식을 중지했어요.'
}
function confirmTranscript() {
  emit('transcript', transcript.value)
  emit('close')
}
function start() {
  stopAudio()
  const browser = window as Window & {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  const Constructor =
    browser.SpeechRecognition ?? browser.webkitSpeechRecognition
  if (!Constructor) {
    state.value = 'error'
    message.value =
      '이 브라우저에서는 음성 인식을 지원하지 않아요. 아래에 질문을 직접 입력해주세요.'
    return
  }
  recognition = new Constructor()
  const current = ++generation
  recognition.lang = 'ko-KR'
  recognition.continuous = false
  recognition.interimResults = false
  recognition.onresult = (event) => {
    if (current !== generation) return
    transcript.value = Array.from(event.results)
      .map((result) => result[0]?.transcript ?? '')
      .join(' ')
    state.value = 'done'
    message.value = '인식한 내용을 확인하고 수정해주세요.'
  }
  recognition.onerror = (event) => {
    if (current !== generation) return
    state.value = 'error'
    message.value =
      event.error === 'not-allowed'
        ? '마이크 권한이 허용되지 않았어요. 질문을 직접 입력해도 괜찮아요.'
        : '음성을 인식하지 못했어요. 다시 시도하거나 질문을 입력해주세요.'
  }
  recognition.onend = () => {
    if (current !== generation) return
    if (state.value === 'listening') {
      state.value = 'ready'
      message.value = '말씀을 듣지 못했어요. 다시 시작하거나 직접 입력해주세요.'
    }
  }
  registerRecognitionStop(stop)
  try {
    recognition.start()
    state.value = 'listening'
    message.value = '듣고 있어요. 궁금한 내용을 말씀해주세요.'
  } catch {
    state.value = 'error'
    message.value = '마이크를 시작하지 못했어요. 질문을 직접 입력해주세요.'
  }
}
onBeforeUnmount(() => {
  stop()
  registerRecognitionStop(undefined)
})
</script>
<template>
  <BaseDialog
    title="음성으로 대화하기"
    labelledby="voice-dialog-title"
    @close="emit('close')"
    ><div class="voice-body">
      <div
        class="microphone-stage"
        :class="{ listening: state === 'listening' }"
      >
        <ThreeDIcon kind="mic" :size="196" />
      </div>
      <div
        class="voice-bars"
        aria-hidden="true"
        :class="{ active: state === 'listening' }"
      >
        <i v-for="n in 9" :key="n" :style="{ '--bar': n }" />
      </div>
      <h3>
        {{
          state === 'listening'
            ? '듣고 있어요'
            : state === 'done'
              ? '이렇게 말씀하셨나요?'
              : '무엇이 궁금하세요?'
        }}
      </h3>
      <p role="status">{{ message }}</p>
      <button
        v-if="state !== 'listening'"
        type="button"
        class="button button-primary"
        @click="start"
      >
        <AppIcon name="Mic" />{{
          state === 'ready' ? '말하기 시작' : '다시 말하기'
        }}</button
      ><button v-else class="button button-secondary" @click="stopListening">
        <AppIcon name="Square" />듣기 중지
      </button>
    </div>
    <label class="form-field"
      ><span>질문 확인·수정</span
      ><textarea
        v-model="transcript"
        rows="2"
        maxlength="2000"
        placeholder="인식 결과를 수정하거나 직접 입력해주세요"
      /></label
    ><button
      class="button button-primary full-width"
      :disabled="!transcript.trim()"
      @click="confirmTranscript"
    >
      대화 입력창으로 가져오기
    </button>
    <p class="fine-print">
      질문은 전송 전에 다시 확인해요. 음성 인식은 브라우저 기능을 사용하며
      비밀번호는 말씀하지 마세요.
    </p></BaseDialog
  >
</template>
