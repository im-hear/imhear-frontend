<script setup lang="ts">
import { watch } from 'vue'
import { storeToRefs } from 'pinia'
import { usePwaStore } from '@/stores/pwa'
import { stopAudio } from '@/features/accessibility/stores/audio'
const pwa = usePwaStore()
const { offline, updateReady, updating, message } = storeToRefs(pwa)
watch(offline, (value) => {
  if (value) stopAudio()
})
</script>
<template>
  <aside
    v-if="offline || updateReady"
    class="pwa-status"
    aria-label="앱 연결과 업데이트"
  >
    <div role="status" aria-live="polite" aria-atomic="true">
      <template v-if="offline">
        <strong>인터넷 연결이 끊겼어요</strong>
        <p>시세·잔고는 마지막 조회 결과예요. 다시 연결한 뒤 확인해주세요.</p>
      </template>
      <template v-else>
        <strong>새 버전이 준비됐어요</strong>
        <p>입력 중인 내용을 마친 뒤 업데이트해주세요.</p>
      </template>
    </div>
    <button
      v-if="updateReady && !offline"
      type="button"
      class="button button-primary"
      :disabled="updating"
      @click="pwa.applyUpdate"
    >
      {{ updating ? '업데이트 적용 중' : '업데이트 적용' }}
    </button>
    <p v-if="message && updateReady" role="status">{{ message }}</p>
  </aside>
</template>
<style scoped>
.pwa-status {
  margin: 1rem auto;
  max-width: 1200px;
  border: 1px solid var(--control-line);
  border-radius: 16px;
  padding: 1rem;
  background: var(--surface);
  color: var(--ink);
}
.pwa-status p {
  margin: 0.5rem 0;
  line-height: 1.6;
}
.pwa-status .button {
  margin-top: 0.5rem;
}
</style>
