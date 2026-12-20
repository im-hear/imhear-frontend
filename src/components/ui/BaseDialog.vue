<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
const props = defineProps<{
  title: string
  labelledby: string
  focusTitle?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const titleElement = ref<HTMLElement>()
let previous: HTMLElement | null = null
onMounted(() => {
  previous =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  dialog.value?.showModal()
  if (props.focusTitle) titleElement.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  dialog.value?.close()
  if (previous?.isConnected && previous !== document.body) previous.focus()
  else {
    const heading = document.querySelector<HTMLElement>('main h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus()
  }
})
</script>
<template>
  <dialog
    ref="dialog"
    class="dialog"
    :aria-labelledby="labelledby"
    @cancel.prevent="emit('close')"
  >
    <header class="dialog-header">
      <h2
        :id="labelledby"
        ref="titleElement"
        :tabindex="focusTitle ? -1 : undefined"
      >
        {{ title }}
      </h2>
      <button
        type="button"
        class="icon-button"
        aria-label="닫기"
        :autofocus="!focusTitle"
        @click="emit('close')"
      >
        <AppIcon name="X" />
      </button>
    </header>
    <div class="dialog-content"><slot /></div>
    <footer v-if="$slots.actions" class="dialog-actions">
      <slot name="actions" />
    </footer>
  </dialog>
</template>
