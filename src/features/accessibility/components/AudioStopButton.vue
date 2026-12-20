<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import {
  audioMessage,
  stopAudioWithFeedback,
} from '@/features/accessibility/stores/audio'

withDefaults(
  defineProps<{ label?: string; iconOnly?: boolean; caption?: string }>(),
  {
    label: '모든 소리 중지',
    iconOnly: false,
    caption: '',
  },
)
const stopped = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function stop() {
  stopAudioWithFeedback()
  stopped.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    stopped.value = false
  }, 2000)
}
watch(audioMessage, (message) => {
  if (message !== '음성 재생을 중지했어요.') stopped.value = false
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <span class="audio-stop-control">
    <button
      type="button"
      class="button button-secondary audio-stop-button"
      :class="{ 'is-stopped': stopped, 'audio-stop-button--icon': iconOnly }"
      :aria-label="label"
      :title="
        iconOnly ? (stopped ? '모든 소리를 중지했어요' : label) : undefined
      "
      @click="stop"
    >
      <AppIcon :name="stopped ? 'Check' : 'Square'" :size="20" /><span
        :class="{ 'sr-only': iconOnly }"
        >{{ stopped ? '중지했어요' : label }}</span
      >
      <span v-if="caption" aria-hidden="true">{{
        stopped ? '중지됨' : caption
      }}</span>
    </button>
  </span>
</template>
