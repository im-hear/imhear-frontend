<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import BaseDialog from './BaseDialog.vue'
import AppIcon from './AppIcon.vue'
import AudioStopButton from './AudioStopButton.vue'
import { preferences } from '../composables/preferences'
import { audioMessage, speak, stopAudio } from '../composables/audio'

defineProps<{ landing: boolean }>()
const emit = defineEmits<{ close: [] }>()
const narration =
  'ImHear 조작 안내입니다. 키보드는 Tab과 Shift Tab으로 이동하고 Enter로 선택하세요. 휴대폰 화면읽기는 좌우로 스와이프하고 두 번 탭해 선택하세요. 상단에서 화면 전체 읽기와 소리 중지를 사용할 수 있어요. Escape 키로 도움말을 닫을 수 있어요.'
function read() {
  speak(narration)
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
