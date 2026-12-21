<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { createConversation } from '@/features/agent/stores/conversation'
import {
  speak,
  stopAudio,
  stopAudioWithFeedback,
} from '@/features/accessibility/stores/audio'
import GuideNote from '@/components/ui/GuideNote.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import VoiceDialog from '@/features/agent/components/VoiceDialog.vue'
import BrandMark from '@/components/common/BrandMark.vue'
import { createTripleTap } from '@/utils/tripleTap'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { agentVoiceRequest } from '@/features/agent/composables/useAgentShortcut'
const { preferences } = usePreferencesStore()
const route = useRoute()
const { messages, pending, send, stop, reset } = createConversation()
const question = ref('')
const voiceOpen = ref(route.query.voice === '1')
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
const end = ref<HTMLElement>()
const suggested = [
  '삼성전자 현재가 알려줘',
  '삼성전자 뉴스 살펴보기',
  '삼성전자 모의 매수하기',
]
const toolStatus = {
  running: '진행 중',
  done: '조회 완료',
  stopped: '중지됨',
  unavailable: '연결 필요',
  linked: '바로가기',
  clarify: '입력 필요',
}
function newConversation() {
  reset()
  stopAudio()
}
async function editQuestion(value: string) {
  question.value = value
  await nextTick()
  input.value?.focus()
}
async function submit(text = question.value) {
  if (!text.trim() || pending.value) return
  send(text)
  question.value = ''
  await nextTick()
  end.value?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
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
    @pointerdown="tripleTap.down"
    @pointermove="tripleTap.move"
    @pointerup="tripleTap.up"
    @pointercancel="tripleTap.cancel"
  >
    <div class="agent-page-header">
      <div>
        <h1>투자 에이전트</h1>
        <span class="section-caption">대화와 도구 실행</span>
      </div>
      <button
        class="button button-secondary button-small"
        @click="newConversation"
      >
        <AppIcon name="Plus" :size="18" />새 대화
      </button>
    </div>
    <div class="conversation">
      <div v-if="!messages.length" class="chat-welcome">
        <ThreeDIcon kind="agent" :size="148" />
        <h2>무엇이 궁금하세요?</h2>
        <div class="suggested-prompts">
          <button
            v-for="(text, index) in suggested"
            :key="text"
            @click="submit(text)"
          >
            <AppIcon
              :name="
                index === 0
                  ? 'ChartNoAxesCombined'
                  : index === 1
                    ? 'Newspaper'
                    : 'Wallet'
              "
            /><span>{{ text }}</span
            ><AppIcon name="ArrowUpRight" :size="18" />
          </button>
        </div>
        <GuideNote title="종목 이름이나 6자리 코드를 알려주세요" icon="Volume2"
          >현재가를 조회하거나 뉴스와 공시 목록을 열 수 있어요. 모의주문은
          초안에서 조건을 확인하고 패스키로 승인해 주세요.</GuideNote
        >
      </div>
      <article v-for="message in messages" :key="message.id" class="chat-turn">
        <h2 class="sr-only">질문과 답변</h2>
        <div class="user-message">{{ message.question }}</div>
        <div class="assistant-message">
          <span class="assistant-label"
            ><BrandMark :size="26" />ImHear
            <span class="badge">조회 도구</span></span
          >
          <div
            v-for="tool in message.tools"
            :key="tool.title"
            class="tool-card"
          >
            <component
              :is="preferences.mode === 'voice' ? 'div' : 'details'"
              :open="preferences.mode !== 'voice' ? true : undefined"
            >
              <component
                :is="preferences.mode === 'voice' ? 'div' : 'summary'"
                class="tool-heading"
              >
                <AppIcon
                  :name="
                    tool.state === 'running'
                      ? 'LoaderCircle'
                      : tool.state === 'linked'
                        ? 'Newspaper'
                        : tool.state === 'done'
                          ? 'Check'
                          : tool.state === 'stopped'
                            ? 'Square'
                            : 'CircleAlert'
                  "
                  :class="{ spinning: tool.state === 'running' }"
                  :size="18"
                /><strong>{{ tool.title }}</strong
                ><span class="tool-status">{{ toolStatus[tool.state] }}</span>
              </component>
              <p>{{ tool.detail }}</p>
              <span class="section-caption">{{
                tool.sample ? '검증용 재생 데이터 · 실제 시세 아님' : ''
              }}</span>
            </component>
          </div>
          <p v-if="message.answer" class="answer-text">{{ message.answer }}</p>
          <RouterLink
            v-for="link in [message.link, message.disclosureLink].filter(
              (link) => link !== undefined,
            )"
            :key="link.to"
            :to="link.to"
            class="result-link"
            >{{ link.label }}<AppIcon name="ArrowUpRight" :size="18"
          /></RouterLink>
          <div v-if="message.answer" class="answer-controls">
            <button
              class="text-button"
              @click="
                speak(message.answer, {
                  title: '답변 읽기',
                  message: '투자 에이전트의 답변을 읽고 있어요.',
                })
              "
            >
              <AppIcon name="Volume2" :size="18" />답변 듣기</button
            ><button class="text-button" @click="stopAudioWithFeedback">
              <AppIcon name="Square" />음성 중지</button
            ><button
              class="text-button"
              @click="editQuestion(message.question)"
            >
              <AppIcon name="SlidersHorizontal" />질문 수정
            </button>
          </div>
        </div>
      </article>
      <div ref="end" />
    </div>
    <div class="chat-composer">
      <p v-if="pending" role="status" class="composer-status">
        현재가를 조회하고 있어요.<button class="text-button" @click="stop">
          요청 중지
        </button>
      </p>
      <form @submit.prevent="submit()">
        <label for="agent-input" class="sr-only"
          >투자 에이전트에게 질문하기</label
        ><textarea
          id="agent-input"
          ref="input"
          v-model="question"
          rows="2"
          maxlength="2000"
          placeholder="궁금한 내용을 물어보세요"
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
            <AppIcon name="ArrowUpRight" />
          </button>
        </div>
      </form>
      <p class="fine-print">
        <template v-if="preferences.tripleTap"
          >화면의 글자나 빈 곳을 빠르게 세 번 터치하면 음성으로
          질문해요.</template
        >
        인식이 끝나면 바로 검색해요. 주문은 내용을 확인하고 직접 승인해야 해요.
      </p>
    </div>
    <VoiceDialog
      v-if="voiceOpen"
      :auto-start="voiceAutoStart"
      @close="voiceOpen = false"
      @transcript="receive"
    />
  </div>
</template>
