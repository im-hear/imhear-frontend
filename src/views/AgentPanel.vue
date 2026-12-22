<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import AgentView from '@/views/AgentView.vue'
defineProps<{ voice: boolean }>()
const emit = defineEmits<{ close: [] }>()
const panel = ref<HTMLDialogElement>()
const ready = ref(false)
onMounted(() => {
  panel.value?.showModal()
  ready.value = true
})
onBeforeUnmount(() => panel.value?.close())
</script>
<template>
  <Teleport to="body">
    <dialog
      ref="panel"
      class="agent-panel"
      data-voice-panel
      aria-label="투자 에이전트"
      @cancel.prevent="emit('close')"
      @click.self="emit('close')"
    >
      <AgentView
        v-if="ready"
        floating
        :start-voice="voice"
        @dismiss="emit('close')"
      />
    </dialog>
  </Teleport>
</template>
<style scoped>
.agent-panel {
  position: fixed;
  inset: auto max(16px, env(safe-area-inset-right))
    max(16px, env(safe-area-inset-bottom)) auto;
  width: min(480px, calc(100vw - 32px));
  max-width: none;
  height: min(740px, calc(100dvh - 32px));
  max-height: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: var(--canvas);
  color: var(--ink);
  box-shadow: 0 12px 54px #10255733;
  overscroll-behavior: contain;
}
.agent-panel::backdrop {
  background: rgb(12 26 48 / 20%);
}
:global(body:has(.agent-panel[open])) {
  overflow: hidden;
}
@media (width < 600px) {
  .agent-panel {
    width: 100%;
    height: min(88dvh, 800px);
    inset: auto 0 0;
    border-radius: 24px 24px 0 0;
    padding-bottom: env(safe-area-inset-bottom);
  }
}
</style>
