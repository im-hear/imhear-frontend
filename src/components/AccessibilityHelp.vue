<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import BaseDialog from './BaseDialog.vue'
import AppIcon from './AppIcon.vue'
import AudioStopButton from './AudioStopButton.vue'
import { preferences, updatePreferences } from '../composables/preferences'
import { audioMessage, speak, stopAudio } from '../composables/audio'

defineProps<{ landing: boolean }>()
const emit = defineEmits<{ close: [] }>()
const narration =
  'ImHear 조작 안내입니다. 키보드는 Tab과 Shift Tab으로 이동하고 Enter로 선택하세요. 휴대폰 화면읽기는 좌우로 스와이프하고 두 번 탭해 선택하세요. 상단에서 화면 전체 읽기와 소리 중지를 사용할 수 있어요. Escape 키로 도움말을 닫을 수 있어요.'
function read() {
  speak(narration)
}
function screenReader(event: Event) {
  updatePreferences({
    screenReader: (event.target as HTMLInputElement).checked,
  })
  stopAudio()
}
function toggleFocusSpeech(event: Event) {
  updatePreferences({ focusSpeech: (event.target as HTMLInputElement).checked })
  stopAudio()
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
          <dd>
            <kbd>Tab</kbd> 이동 · <kbd>Shift + Tab</kbd> 이전<br /><kbd
              >Enter</kbd
            >
            선택 · <kbd>Esc</kbd> 닫기
          </dd>
        </div>
        <div>
          <dt>휴대폰</dt>
          <dd>화면읽기: 좌우 스와이프로 이동,<br />두 번 탭으로 선택</dd>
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
      <label class="guide-option"
        ><input
          type="checkbox"
          :checked="preferences.screenReader"
          aria-describedby="guide-reader-help"
          @change="screenReader"
        /><span>화면읽기를 사용하고 있어요</span></label
      >
      <p id="guide-reader-help" class="fine-print">
        음성이 겹치지 않도록 앱의 자동 낭독을 꺼요.
      </p>
      <details class="guide-settings">
        <summary>음성·탐색 설정</summary>
        <label class="guide-option"
          ><input
            type="checkbox"
            :checked="preferences.focusSpeech"
            :disabled="preferences.screenReader"
            @change="toggleFocusSpeech"
          /><span>초점 이동 시 항목 읽기</span></label
        >
        <p class="fine-print">
          선택한 항목 이름을 읽어요. 입력한 비밀번호는 읽지 않아요.
        </p>
        <label class="guide-option"
          ><input
            type="checkbox"
            :checked="preferences.assistedNavigation"
            :disabled="preferences.screenReader"
            @change="
              updatePreferences({
                assistedNavigation: ($event.target as HTMLInputElement).checked,
              })
            "
          /><span>앱 보조 탐색 사용</span></label
        >
        <p class="fine-print">
          키보드 위·아래 방향키, 본문 위 스와이프 영역 또는 이전·다음 버튼으로
          이동해요.
        </p>
      </details>
      <label class="guide-option"
        ><input
          type="checkbox"
          :checked="preferences.autoHelp"
          @change="
            updatePreferences({
              autoHelp: ($event.target as HTMLInputElement).checked,
            })
          "
        /><span>다음 방문에도 첫 조작 안내 보기</span></label
      >
      <button
        type="button"
        class="button button-primary full-width"
        @click="emit('close')"
      >
        안내를 확인했어요
      </button>
    </div>
  </BaseDialog>
</template>
