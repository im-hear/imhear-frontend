<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { readPage, speechMode, stopAudio } from '../composables/audio'
import { collectPageNarration } from '../domain/pageNarration'

const reading = computed(() => speechMode.value === 'page')
const label = computed(() =>
  reading.value ? '화면 전체 읽기 중지' : '화면 전체 읽기',
)
function toggle() {
  if (reading.value) {
    stopAudio()
    return
  }
  const main = document.getElementById('main-content')
  readPage(main ? collectPageNarration(main) : [])
}
</script>

<template>
  <button
    type="button"
    class="icon-button page-reader-button"
    :class="{ 'is-reading': reading }"
    :aria-label="label"
    :title="label"
    :aria-pressed="reading"
    @click="toggle"
  >
    <AppIcon :name="reading ? 'Square' : 'Volume2'" />
  </button>
</template>
