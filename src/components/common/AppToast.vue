<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { ToastIcon } from '@/stores/toast'

const props = withDefaults(
  defineProps<{
    message: string
    eventId: number
    announce?: boolean
    title?: string
    icon?: ToastIcon
  }>(),
  { title: '화면 읽기', icon: 'Volume2', announce: true },
)
const emit = defineEmits<{ dismiss: [] }>()
const visible = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let hovered = false
let focused = false
function cancelTimer() {
  clearTimeout(timer)
  timer = undefined
}
function schedule() {
  cancelTimer()
  if (visible.value && !hovered && !focused)
    timer = setTimeout(() => {
      visible.value = false
      timer = undefined
    }, 1000)
}
function hover(value: boolean) {
  hovered = value
  schedule()
}
function focus(event: FocusEvent) {
  focused =
    event.type === 'focusin' ||
    (event.relatedTarget instanceof Node &&
      (event.currentTarget as HTMLElement).contains(event.relatedTarget))
  schedule()
}
function dismiss() {
  cancelTimer()
  visible.value = false
  hovered = false
  focused = false
  emit('dismiss')
}
watch(
  () => [props.message, props.eventId],
  () => {
    visible.value = Boolean(props.message)
    if (!visible.value) {
      hovered = false
      focused = false
    }
    schedule()
  },
  { immediate: true },
)
onBeforeUnmount(cancelTimer)
</script>

<template>
  <div
    class="page-reader-announcement sr-only"
    role="status"
    aria-atomic="true"
    data-read-exclude
  >
    <span :key="eventId">{{ announce ? message : '' }}</span>
  </div>
  <Transition name="reader-toast">
    <div
      v-if="visible"
      class="page-reader-status"
      data-read-exclude
      @focusin="focus"
      @focusout="focus"
    >
      <span class="reader-toast-icon" aria-hidden="true"
        ><AppIcon :name="icon" :size="20"
      /></span>
      <div class="reader-toast-copy" aria-hidden="true">
        <strong>{{ title }}</strong>
        <p>{{ message }}</p>
      </div>
      <button
        type="button"
        class="icon-button reader-toast-close"
        :aria-label="`${title} 안내 닫기`"
        @mouseenter="hover(true)"
        @mouseleave="hover(false)"
        @click="dismiss"
      >
        <AppIcon name="X" :size="18" />
      </button>
    </div>
  </Transition>
</template>
