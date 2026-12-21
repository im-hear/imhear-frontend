<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import BaseDialog from '@/components/ui/BaseDialog.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import GuideNote from '@/components/ui/GuideNote.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import {
  stopAudio,
  registerRecognitionStop,
} from '@/features/accessibility/stores/audio'
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult:
    | ((event: {
        results: ArrayLike<
          ArrayLike<{ transcript: string }> & { isFinal: boolean }
        >
      }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  onspeechend: (() => void) | null
}
type RecognitionConstructor = new () => Recognition
const props = defineProps<{ autoStart?: boolean }>()
const emit = defineEmits<{ close: []; transcript: [text: string] }>()
const transcript = ref('')
const state = ref<'ready' | 'listening' | 'processing' | 'error'>('ready')
const capturing = computed(
  () => state.value === 'listening' || state.value === 'processing',
)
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
    previous.onspeechend = null
    previous.abort()
  }
  if (capturing.value) state.value = 'ready'
}
function stopListening() {
  stop()
  message.value = '음성 인식을 중지했어요.'
}
function confirmTranscript() {
  const text = transcript.value.trim()
  if (!text) return
  stop()
  emit('transcript', text)
  emit('close')
}
function start() {
  stopAudio()
  transcript.value = ''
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
  let failed = false
  recognition.lang = 'ko-KR'
  recognition.continuous = false
  recognition.interimResults = true
  recognition.onresult = (event) => {
    if (current !== generation || failed) return
    const results = Array.from(event.results)
    transcript.value = results
      .map((result) => result[0]?.transcript ?? '')
      .join(' ')
      .trim()
    if (
      results.length &&
      results.every((result) => result.isFinal) &&
      transcript.value
    )
      confirmTranscript()
  }
  recognition.onspeechend = () => {
    if (current !== generation || failed || state.value !== 'listening') return
    state.value = 'processing'
    message.value = '인식이 완료되면 입력한 질문으로 자동 검색해요.'
    try {
      recognition?.stop()
    } catch {
      failed = true
      stop()
      state.value = 'error'
      message.value =
        '인식을 마무리하지 못했어요. 다시 말하거나 직접 입력해주세요.'
    }
  }
  recognition.onerror = (event) => {
    if (current !== generation) return
    failed = true
    stop()
    transcript.value = ''
    state.value = 'error'
    message.value =
      event.error === 'not-allowed'
        ? '마이크 권한이 허용되지 않았어요. 질문을 직접 입력해도 괜찮아요.'
        : '음성을 인식하지 못했어요. 다시 시도하거나 질문을 입력해주세요.'
  }
  recognition.onend = () => {
    if (current !== generation) return
    stop()
    transcript.value = ''
    if (!failed) {
      message.value = '말씀을 듣지 못했어요. 다시 시작하거나 직접 입력해주세요.'
    }
  }
  registerRecognitionStop(stop)
  try {
    state.value = 'listening'
    message.value = '듣고 있어요. 궁금한 내용을 말씀해주세요.'
    recognition.start()
  } catch {
    stop()
    state.value = 'error'
    message.value = '마이크를 시작하지 못했어요. 질문을 직접 입력해주세요.'
  }
}
onMounted(() => {
  if (props.autoStart) start()
})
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
            : state === 'processing'
              ? '말씀을 정리하고 있어요'
              : '무엇이 궁금하세요?'
        }}
      </h3>
      <p role="status">{{ message }}</p>
      <button
        v-if="!capturing"
        type="button"
        class="button button-primary"
        aria-describedby="voice-send-help"
        @click="start"
      >
        <AppIcon name="Mic" />{{
          state === 'ready' ? '말하기 시작' : '다시 말하기'
        }}</button
      ><button v-else class="button button-secondary" @click="stopListening">
        <AppIcon name="Square" />{{
          state === 'processing' ? '검색 취소' : '듣기 중지'
        }}
      </button>
    </div>
    <label class="form-field"
      ><span>{{ capturing ? '인식 중인 질문' : '질문 직접 입력' }}</span>
      <textarea
        v-model="transcript"
        rows="2"
        maxlength="2000"
        :readonly="capturing"
        :aria-busy="state === 'processing'"
        placeholder="음성 대신 질문을 직접 입력할 수 있어요"
      /></label
    ><button
      class="button button-primary full-width"
      :disabled="capturing || !transcript.trim()"
      @click="confirmTranscript"
    >
      이 질문으로 검색
    </button>
    <GuideNote
      id="voice-send-help"
      icon="Volume2"
      title="말이 끝나면 바로 검색해요"
    >
      브라우저가 음성을 글로 바꿔요. 인식 중에 중지하거나 창을 닫으면 질문을
      보내지 않아요.
    </GuideNote></BaseDialog
  >
</template>
