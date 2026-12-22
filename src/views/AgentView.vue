<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { createConversation } from '@/features/agent/stores/conversation'
import { askAgent } from '@/features/agent/api/questions'
import { useAuthSession } from '@/features/auth/stores/session'
import {
  speak,
  stopAudio,
  stopAudioWithFeedback,
} from '@/features/accessibility/stores/audio'
import { ArrowUp, PencilLine, SquarePen } from '@lucide/vue'
import AgentResult from '@/features/agent/components/AgentResult.vue'
import StockLogo from '@/features/stock/components/StockLogo.vue'
import { stocks } from '@/features/stock/utils/stockCatalog'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import VoiceDialog from '@/features/agent/components/VoiceDialog.vue'
import BrandMark from '@/components/common/BrandMark.vue'
import { createTripleTap } from '@/utils/tripleTap'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { agentVoiceRequest } from '@/features/agent/composables/useAgentShortcut'
const { preferences } = usePreferencesStore()
const props = defineProps<{ floating?: boolean; startVoice?: boolean }>()
const emit = defineEmits<{ dismiss: [] }>()
const route = useRoute()
const auth = useAuthSession()
const { messages, pending, send, stop, reset } = createConversation(
  () =>
    auth.state.status === 'authenticated'
      ? (query, signal, symbol) => askAgent(auth, query, signal, symbol)
      : undefined,
  auth,
)
const question = ref('')
const preparingQuestion = ref(false)
const voiceOpen = ref(
  props.floating ? props.startVoice === true : route.query.voice === '1',
)
const voiceAutoStart = ref(voiceOpen.value)
const tripleTap = createTripleTap(
  openVoice,
  () =>
    preferences.tripleTap &&
    !preferences.screenReader &&
    !voiceOpen.value &&
    !pending.value,
)
watch(agentVoiceRequest, openVoice)
const input = ref<HTMLTextAreaElement>()
const thread = ref<HTMLElement>()
const selected = ref(stocks[0]!)
const suggested = [
  { kind: 'chart', title: '현재가', prompt: '현재가 알려줘' },
  {
    kind: 'chart',
    title: '한 달 분석',
    prompt: '최근 한 달 동안 주가 흐름은 어때?',
  },
  {
    kind: 'chart',
    title: '3개월 분석',
    prompt: '최근 3개월 주가 흐름을 분석해 줘',
  },
  {
    kind: 'news',
    title: '뉴스·공시 요약',
    prompt: '최근 뉴스와 공시 요약해 줘',
  },
  { kind: 'news', title: '기업 뉴스', prompt: '뉴스 살펴보기' },
  { kind: 'disclosure', title: '전자공시', prompt: '공시 확인하기' },
  { kind: 'wallet', title: '모의주문 초안', prompt: '모의 매수하기' },
] as const
async function newConversation() {
  reset()
  question.value = ''
  stopAudio()
  await nextTick()
  input.value?.focus()
}
async function editQuestion(value: string) {
  question.value = value
  await nextTick()
  input.value?.focus()
}
async function submit(text = question.value) {
  if (!text.trim() || pending.value || preparingQuestion.value) return
  preparingQuestion.value = true
  try {
    // Direct navigation can mount the composer before the stored session is restored.
    await auth.restore()
  } catch {
    // The conversation retains its public read-only flow if restoration is unavailable.
  } finally {
    preparingQuestion.value = false
  }
  void send(text, selected.value.symbol)
  question.value = ''
  await nextTick()
  thread.value?.lastElementChild?.scrollIntoView({
    block: 'nearest',
    behavior: 'instant',
  })
}
async function receive(text: string) {
  question.value = text.trim()
  voiceOpen.value = false
  await nextTick()
  await submit()
  await nextTick()
  input.value?.focus()
}
function openVoice() {
  if (pending.value || voiceOpen.value) return
  voiceAutoStart.value = true
  voiceOpen.value = true
}
function handleComposerKeydown(event: KeyboardEvent) {
  if (
    event.key !== 'Enter' ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.shiftKey ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  )
    return
  event.preventDefault()
  void submit()
}
onBeforeUnmount(() => {
  stop()
  stopAudio()
})
</script>
<template>
  <div
    class="agent-page page-enter"
    :class="{ empty: !messages.length, floating }"
    @pointerdown="tripleTap.down"
    @pointermove="tripleTap.move"
    @pointerup="tripleTap.up"
    @pointercancel="tripleTap.cancel"
  >
    <header class="agent-page-header">
      <h1>투자 에이전트</h1>
      <button class="new-chat" @click="newConversation">
        <SquarePen :size="17" aria-hidden="true" />새 대화
      </button>
      <button
        v-if="floating"
        type="button"
        aria-label="에이전트 닫기"
        class="icon-button"
        @click="emit('dismiss')"
      >
        <AppIcon name="X" :size="20" />
      </button>
    </header>
    <div v-if="!messages.length" class="chat-welcome">
      <ThreeDIcon kind="agent" :size="84" />
      <h2>무엇이 궁금하세요?</h2>
    </div>
    <div
      v-else
      ref="thread"
      class="conversation"
      role="region"
      aria-label="대화 내역"
      tabindex="0"
    >
      <article v-for="message in messages" :key="message.id" class="chat-turn">
        <h2 class="sr-only">질문과 답변</h2>
        <div class="user-message">{{ message.question }}</div>
        <div class="assistant-message">
          <span class="assistant-label"><BrandMark :size="26" /></span>
          <AgentResult :message="message" />
          <div v-if="message.answer" class="answer-controls">
            <button
              class="text-button"
              @click="
                speak(
                  [message.answer, message.evidence].filter(Boolean).join(' '),
                  {
                    title: '답변 읽기',
                    message: '투자 에이전트의 답변을 읽고 있어요.',
                  },
                )
              "
            >
              <AppIcon name="Volume2" :size="18" />답변 듣기</button
            ><button class="text-button" @click="stopAudioWithFeedback">
              <AppIcon name="Square" :size="16" />음성 중지</button
            ><button
              class="text-button"
              @click="editQuestion(message.question)"
            >
              <PencilLine :size="17" aria-hidden="true" />질문 수정
            </button>
          </div>
        </div>
      </article>
    </div>
    <div class="chat-composer">
      <p v-if="pending" role="status" class="composer-status loading-status">
        현재가를 조회하고 있어요.
      </p>
      <form @submit.prevent="submit()">
        <label for="agent-input" class="sr-only"
          >투자 에이전트에게 질문하기</label
        ><textarea
          id="agent-input"
          ref="input"
          v-model="question"
          :rows="messages.length ? 1 : 2"
          maxlength="2000"
          placeholder="종목명이나 6자리 코드로 질문해 보세요"
          @keydown="handleComposerKeydown"
        />
        <div class="composer-actions">
          <button
            type="button"
            class="text-button"
            :disabled="pending"
            @click="openVoice"
          >
            <AppIcon name="Mic" />음성 대화</button
          ><button
            v-if="pending"
            type="button"
            class="send-button"
            aria-label="요청 중지"
            @click="stop"
          >
            <AppIcon name="Square" /></button
          ><button
            v-else
            type="submit"
            class="send-button"
            aria-label="질문 보내기"
            :disabled="!question.trim()"
          >
            <ArrowUp :size="23" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
    <section v-if="!messages.length" class="suggestions" aria-label="추천 질문">
      <div class="suggestion-heading">
        <h3>추천 질문</h3>
        <label class="company">
          <StockLogo :stock="selected" :size="23" />
          <span>{{ selected.name }}</span>
          <AppIcon name="ChevronDown" :size="16" />
          <select v-model="selected" aria-label="추천 질문 종목">
            <option v-for="stock in stocks" :key="stock.symbol" :value="stock">
              {{ stock.name }}
            </option>
          </select>
        </label>
      </div>
      <div class="suggested-prompts">
        <button
          v-for="item in suggested"
          :key="item.prompt"
          @click="submit(selected.name + ' ' + item.prompt)"
        >
          <ThreeDIcon :kind="item.kind" :size="46" />
          <span
            ><strong aria-hidden="true">{{ item.title }}</strong
            ><span class="example"
              >{{ selected.name }} {{ item.prompt }}</span
            ></span
          >
          <AppIcon name="ArrowUpRight" :size="16" />
        </button>
      </div>
    </section>
    <p class="chat-note">
      모의주문은 초안을 확인하고 패스키로 승인해야 실행돼요.
    </p>
    <VoiceDialog
      v-if="voiceOpen"
      :auto-start="voiceAutoStart"
      @close="voiceOpen = false"
      @transcript="receive"
    />
  </div>
</template>
<style scoped>
.agent-page {
  max-width: 780px;
  margin: auto;
  display: flex;
  flex-direction: column;
  height: calc(100dvh - var(--header-height) - var(--nav-height) - 32px);
  min-height: max(440px, 29rem);
  overflow-wrap: anywhere;
}
.agent-page.empty {
  height: auto;
  min-height: calc(100dvh - var(--header-height) - var(--nav-height) - 32px);
}
.agent-page-header,
.new-chat,
.assistant-label,
.answer-controls,
.composer-actions,
.suggestion-heading,
.company,
.suggested-prompts button,
.composer-actions button {
  display: flex;
  align-items: center;
  gap: 8px;
}
.agent-page-header,
.suggestion-heading,
.composer-actions {
  justify-content: space-between;
  flex-wrap: wrap;
}
.agent-page-header h1 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
}
.new-chat,
.company {
  font-weight: 600;
  font-size: 0.9rem;
  min-height: 44px;
  padding-inline: 10px;
  border-radius: 12px;
}
.new-chat:hover,
.company:hover,
.answer-controls button:hover,
.composer-actions .text-button:hover {
  background: var(--blue-soft);
  color: var(--focus);
}
.chat-welcome {
  margin: auto 0 24px;
  text-align: center;
  padding-top: clamp(18px, 5vh, 70px);
}
.chat-welcome :deep(.three-d) {
  display: block;
  margin: 0 auto 10px;
}
.chat-welcome h2 {
  margin: 0;
  letter-spacing: -0.045em;
  font-size: clamp(1.65rem, 3vw, 2.15rem);
  line-height: 1.3;
}
.chat-composer {
  padding-top: 8px;
}
.chat-composer form {
  border: 1px solid var(--control-line);
  border-radius: 24px;
  background: var(--surface);
  padding: 16px 14px 12px;
  box-shadow: 0 6px 26px rgb(20 50 100 / 7%);
}
.chat-composer form:focus-within {
  border-color: var(--focus);
  box-shadow: 0 0 0 2px var(--focus);
}
.chat-composer textarea {
  display: block;
  resize: none;
  padding: 2px 6px;
  margin: 0 0 8px;
  width: 100%;
  line-height: 1.5;
  font-size: 1.0625rem;
  background: transparent;
  border: 0;
  outline: none;
  field-sizing: content;
  min-height: 3.3em;
  max-height: 9em;
}
.chat-composer textarea::placeholder {
  color: var(--muted);
}
.composer-actions .text-button,
.answer-controls .text-button {
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 600;
  padding: 6px 8px;
  min-height: 44px;
  border-radius: 12px;
  text-decoration: none;
}
.composer-actions .text-button {
  background: var(--soft);
  color: var(--ink);
  padding-inline: 14px;
  border-radius: 24px;
}
.send-button {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  justify-content: center;
  background: var(--brand);
  color: white;
}
.send-button:disabled {
  background: var(--soft);
  color: var(--muted);
  border: 0;
}
.send-button:hover:enabled {
  background: var(--brand-hover);
}
.composer-status,
.chat-note {
  font-size: 0.875rem;
  color: var(--muted);
  margin: 8px 0;
  line-height: 1.5;
}
.chat-note {
  text-align: center;
  text-wrap: balance;
  word-break: keep-all;
}
.suggestions {
  margin: 20px 0 auto;
}
.suggestion-heading {
  margin-bottom: 10px;
}
.suggestion-heading h3 {
  font-size: 0.95rem;
  margin: 0;
  color: var(--muted);
}
.company {
  position: relative;
  cursor: pointer;
}
.company:focus-within {
  outline: 3px solid var(--focus);
}
.company select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.suggested-prompts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.suggested-prompts button {
  padding: 17px 16px;
  border-radius: 18px;
  border: 1px solid var(--line);
  background: var(--surface);
  gap: 14px;
  text-align: left;
  font-size: 0.9rem;
  color: var(--muted);
  line-height: 1.5;
  word-break: keep-all;
}
.suggested-prompts button:hover {
  border-color: var(--focus);
  background: var(--blue-soft);
}
.suggested-prompts button > span:nth-child(2) {
  flex: 1;
  min-width: 0;
}
.suggested-prompts strong {
  display: block;
  color: var(--ink);
  font-size: 1rem;
  margin-bottom: 3px;
}
.conversation {
  overflow-y: auto;
  flex: 1;
  min-height: 10rem;
  padding: 14px 8px 4px;
  scroll-padding-block: 12px;
}
.chat-turn + .chat-turn {
  margin-top: 28px;
}
.user-message {
  border-radius: 20px 20px 5px 20px;
  padding: 12px 18px;
  background: var(--blue-soft);
  margin: 0 0 22px auto;
  width: fit-content;
  max-width: 86%;
  white-space: pre-wrap;
  line-height: 1.55;
}
.assistant-label {
  font-weight: 700;
  margin: 0 0 10px;
}
.answer-controls {
  flex-wrap: wrap;
  gap: 2px;
  margin-top: 6px;
}
@media (width < 768px) {
  .agent-page {
    height: calc(100dvh - var(--header-height) - var(--nav-height) - 20px);
  }
  .agent-page.empty {
    min-height: calc(100dvh - var(--header-height) - var(--nav-height) - 20px);
  }
  .chat-welcome {
    margin-top: 0;
    padding-top: clamp(12px, 4dvh, 42px);
    margin-bottom: 12px;
  }
  .chat-welcome :deep(.three-d) {
    width: 62px !important;
    height: 62px !important;
    margin-bottom: 6px;
  }
  .chat-welcome h2 {
    font-size: 1.45rem;
  }
  .agent-page:not(.empty) .chat-composer textarea {
    min-height: 1.8em;
  }
  .agent-page:not(.empty) .chat-composer form {
    padding: 10px;
  }
  .chat-composer form {
    padding: 12px;
  }
  .suggestions {
    margin-top: 10px;
  }
  .suggested-prompts {
    gap: 8px;
  }
  .suggested-prompts button {
    padding: 12px;
    gap: 8px;
  }
  .suggested-prompts button > svg {
    display: none;
  }
  .conversation {
    padding-inline: 4px;
  }
}
@container (width < 34rem) {
  .suggested-prompts button {
    padding: 10px;
    gap: 6px;
  }
  .suggested-prompts :deep(.three-d) {
    width: 34px !important;
    height: 34px !important;
  }
  .suggested-prompts strong {
    margin: 0;
    font-size: 0.95rem;
  }
  .suggested-prompts .example {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
@container (width < 20rem) {
  .suggested-prompts {
    grid-template-columns: 1fr;
  }
}
.suggestions {
  container-type: inline-size;
}
@media (forced-colors: active) {
  .chat-composer textarea:focus-visible {
    outline: 2px solid Highlight;
  }
}
.agent-page.floating {
  height: 100%;
  min-height: 0;
  padding: 12px 16px;
  overflow: auto;
}
.floating .agent-page-header {
  gap: 4px;
}
.floating .new-chat {
  margin-inline-start: auto;
}
.floating .chat-welcome {
  padding-top: 12px;
  margin-block: auto 10px;
}
.floating .chat-welcome :deep(.three-d) {
  width: 60px !important;
  height: 60px !important;
}
.floating .chat-welcome h2 {
  font-size: 1.4rem;
}
.floating .suggestions {
  margin-top: 10px;
}
.floating .suggested-prompts button > svg {
  display: none;
}
.floating .chat-composer {
  flex: none;
}
.floating .chat-composer textarea {
  min-height: 1.8em;
}
.floating .conversation {
  padding-inline: 4px;
}
</style>
