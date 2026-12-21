<script setup lang="ts">
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import type { DocumentKind } from '../api/documents.api'

defineProps<{ kind: DocumentKind }>()
defineEmits<{ select: [kind: DocumentKind] }>()
const choices = [
  { id: 'news', name: '뉴스', icon: 'news' },
  { id: 'disclosures', name: '공시', icon: 'disclosure' },
] as const
</script>
<template>
  <div class="document-tabs" role="group" aria-label="자료 종류">
    <button
      v-for="item in choices"
      :key="item.id"
      type="button"
      :aria-pressed="kind === item.id"
      @click="$emit('select', item.id)"
    >
      <ThreeDIcon :kind="item.icon" :size="58" />
      {{ item.name }}
    </button>
  </div>
</template>
<style scoped>
.document-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0 0 22px;
}
button {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px 12px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  padding: 10px 6px;
  font-size: 1.125rem;
  font-weight: 650;
  overflow-wrap: anywhere;
}
button[aria-pressed='true'] {
  border-color: var(--focus);
  box-shadow: inset 0 0 0 1px var(--focus);
  background: var(--blue-soft);
  color: var(--focus);
}
button:hover {
  border-color: var(--focus);
}
</style>
