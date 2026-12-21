<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import {
  readPage,
  speechMode,
  stopAudio,
} from '@/features/accessibility/stores/audio'
import { collectPageNarration } from '@/features/accessibility/utils/pageNarration'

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
    class="icon-button header-action page-reader-button"
    :class="{ 'is-reading': reading }"
    :aria-label="label"
    :title="label"
    :aria-pressed="reading"
    @click="toggle"
  >
    <AppIcon :name="reading ? 'Square' : 'Volume2'" />
    <span aria-hidden="true">{{ reading ? '읽기 중지' : '전체 읽기' }}</span>
  </button>
</template>
