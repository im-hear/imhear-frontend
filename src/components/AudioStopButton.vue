<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { audioMessage, stopAudio } from '../composables/audio'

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
  stopAudio()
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
    <span class="sr-only" role="status">{{
      stopped ? '음성 안내와 효과음, 진행 중인 음성 인식을 중지했어요.' : ''
    }}</span>
  </span>
</template>
