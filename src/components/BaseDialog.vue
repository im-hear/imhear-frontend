<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import AppIcon from './AppIcon.vue'
defineProps<{ title: string; labelledby: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
let previous: HTMLElement | null = null
onMounted(() => {
  previous =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  dialog.value?.showModal()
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
      <h2 :id="labelledby">{{ title }}</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="닫기"
        autofocus
        @click="emit('close')"
      >
        <AppIcon name="X" />
      </button>
    </header>
    <slot />
  </dialog>
</template>
