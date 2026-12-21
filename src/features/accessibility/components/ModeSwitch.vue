<script setup lang="ts">
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import OperationHelpButton from '@/features/accessibility/components/OperationHelpButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
const { preferences, updatePreferences } = usePreferencesStore()
</script>
<template>
  <div class="mode-switch" role="group" aria-label="이용 모드">
    <div class="mode-voice-choice">
      <button
        type="button"
        :aria-pressed="preferences.mode === 'large'"
        @click="updatePreferences({ mode: 'large' })"
      >
        <span>큰 글씨 모드</span
        ><AppIcon name="Check" :size="16" class="choice-check" />
      </button>
    </div>
    <div class="mode-voice-choice mode-voice-choice--voice">
      <button
        type="button"
        :aria-pressed="preferences.mode === 'voice'"
        @click="updatePreferences({ mode: 'voice' })"
      >
        <span>음성 모드</span
        ><AppIcon name="Check" :size="16" class="choice-check" />
      </button>
    </div>
    <OperationHelpButton />
  </div>
</template>
