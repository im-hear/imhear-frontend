<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'
import { stopAudio } from '@/features/accessibility/stores/audio'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { useToastStore } from '@/stores/toast'

const { preferences, updatePreferences } = usePreferencesStore()
const { showToast } = useToastStore()

function toggleChartSound() {
  stopAudio()
  updatePreferences({ sound: !preferences.sound })
  showToast(
    preferences.sound
      ? '차트 소리를 켰어요. 차트를 움직이면 가격 변화를 소리로 들을 수 있어요.'
      : '차트 소리를 껐어요.',
    { title: '차트 소리', icon: 'Volume2' },
  )
}
</script>
<template>
  <button
    class="button button-secondary"
    :aria-pressed="preferences.sound"
    @click="toggleChartSound"
  >
    <AppIcon name="Volume2" />{{
      preferences.sound ? '차트 소리 끄기' : '차트 소리 켜기'
    }}
  </button>
</template>
