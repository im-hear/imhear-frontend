<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import BaseDialog from '@/components/ui/BaseDialog.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AudioStopButton from '@/features/accessibility/components/AudioStopButton.vue'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import {
  audioMessage,
  speak,
  stopAudio,
} from '@/features/accessibility/stores/audio'
const { preferences } = usePreferencesStore()

defineProps<{ landing: boolean }>()
const emit = defineEmits<{ close: [] }>()
const narration =
  'ImHear 조작 안내입니다. 키보드는 Tab과 Shift Tab으로 이동하고 Enter로 선택하세요. 휴대폰 화면읽기는 좌우로 스와이프하고 두 번 탭해 선택하세요. 상단에서 화면 전체 읽기와 소리 중지를 사용할 수 있어요. Escape 키로 도움말을 닫을 수 있어요.'
function read() {
  const shortcut =
    preferences.mode === 'voice' && !preferences.screenReader
      ? `${preferences.agentShortcut ? '에이전트는 A 키로 호출할 수 있어요. ' : ''}${preferences.tripleTap ? '화면의 빈 곳을 세 번 터치해도 호출할 수 있어요.' : ''}`
      : ''
  const navigation =
    preferences.mode === 'voice' && !preferences.screenReader
      ? '방향키로 항목을 이동하고 Backspace 키로 이전 페이지로 돌아갈 수 있어요. 입력창과 차트에서는 원래 키 조작을 유지해요.'
      : ''
  speak(`${narration} ${navigation} ${shortcut}`)
}
onMounted(() => {
  if (!preferences.screenReader) read()
})
onBeforeUnmount(stopAudio)
</script>
<template>
  <BaseDialog
    title="조작 도움말"
    labelledby="accessibility-help-title"
    focus-title
    @close="emit('close')"
  >
    <slot />
    <div class="accessibility-help">
      <dl class="guide-commands guide-commands--compact">
        <div>
          <dt>키보드</dt>
          <dd class="guide-keyboard">
            <div class="guide-key-row">
              <span><kbd>Tab</kbd> 이동</span
              ><span><kbd>Shift + Tab</kbd> 이전</span>
            </div>
            <div class="guide-key-row">
              <span><kbd>Enter</kbd> 선택</span><span><kbd>Esc</kbd> 닫기</span>
            </div>
            <template
              v-if="preferences.mode === 'voice' && !preferences.screenReader"
            >
              <div class="guide-key-row">
                <span><kbd>↑ ↓ ← →</kbd> 방향키 이동</span>
              </div>
              <div class="guide-key-row">
                <span><kbd>Backspace</kbd> 이전 페이지</span>
              </div>
            </template>
          </dd>
        </div>
        <div>
          <dt>휴대폰</dt>
          <dd>화면읽기: 좌우 스와이프로 이동,<br />두 번 탭으로 선택</dd>
        </div>
        <div>
          <dt>에이전트</dt>
          <dd>
            <template
              v-if="
                preferences.mode === 'voice' &&
                preferences.agentShortcut &&
                !preferences.screenReader
              "
              ><kbd>A</kbd> 키로 호출<br /></template
            ><template
              v-if="
                preferences.mode === 'voice' &&
                preferences.tripleTap &&
                !preferences.screenReader
              "
              >빈 곳 세 번 터치 또는 </template
            >에이전트 버튼으로 시작
          </dd>
        </div>
        <div>
          <dt>소리</dt>
          <dd>상단에서 전체 읽기·소리 중지</dd>
        </div>
      </dl>
      <div class="guide-audio-controls">
        <AudioStopButton label="음성 안내 중지" /><button
          type="button"
          class="button button-secondary"
          @click="read"
        >
          <AppIcon name="Volume2" :size="18" />안내 다시 듣기
        </button>
      </div>
      <p v-if="audioMessage" class="guide-audio-status" role="status">
        {{ audioMessage }}
      </p>
    </div>
    <template #actions>
      <button
        type="button"
        class="button button-primary full-width"
        @click="emit('close')"
      >
        안내를 확인했어요
      </button>
    </template>
  </BaseDialog>
</template>

<style>
#accessibility-help-title::before {
  content: '';
  display: inline-block;
  width: 1.3em;
  height: 1.3em;
  margin-inline-end: 0.35em;
  vertical-align: -0.28em;
  background: url('/assets/illustrations/help-3d.svg') center / contain
    no-repeat;
}
</style>
