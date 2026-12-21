<script setup lang="ts">
import { onScopeDispose, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { speak, stopAudio } from '@/features/accessibility/stores/audio'
import type { DocumentItem } from '../api/documents.api'
const props = defineProps<{ items: DocumentItem[]; heading: string }>()
let ownsPlayback: ReturnType<typeof speak> | undefined
function stop() {
  if (ownsPlayback?.()) stopAudio()
  ownsPlayback = undefined
}
watch(() => props.items, stop)
onScopeDispose(stop)
function read() {
  const titles = props.items
    .slice(0, 3)
    .map((item, i) => i + 1 + '번. ' + item.title)
  if (!titles.length) return
  ownsPlayback = speak(
    [props.heading + ' 제목 ' + titles.length + '건.', ...titles].join(' '),
    { title: props.heading, message: '최신 제목을 읽고 있어요.' },
  )
}
</script>
<template>
  <button
    v-if="items.length"
    type="button"
    :aria-label="heading + ' 최신 제목 듣기'"
    @click="read"
  >
    <AppIcon name="Volume2" :size="18" />제목 듣기
  </button>
</template>
<style scoped>
button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 10px;
  border: 0;
  border-radius: 12px;
  color: var(--focus);
  background: var(--soft);
  font-size: 0.95rem;
  font-weight: 600;
}
</style>
