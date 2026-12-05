<script setup lang="ts">
import { preferences, updatePreferences } from '../composables/preferences'
import OperationHelpButton from './OperationHelpButton.vue'
</script>
<template>
  <div class="mode-switch" role="group" aria-label="이용 모드">
    <div class="mode-voice-choice">
      <button
        type="button"
        :aria-pressed="preferences.mode === 'large'"
        @click="updatePreferences({ mode: 'large' })"
      >
        큰 글씨 모드
      </button>
    </div>
    <div class="mode-voice-choice mode-voice-choice--voice">
      <button
        type="button"
        :aria-pressed="preferences.mode === 'voice'"
        @click="updatePreferences({ mode: 'voice' })"
      >
        음성 모드</button
      ><OperationHelpButton />
    </div>
  </div>
</template>
