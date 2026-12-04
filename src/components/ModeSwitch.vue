<script setup lang="ts">
import { preferences, updatePreferences } from '../composables/preferences'
</script>
<template>
  <div class="mode-switch" role="group" aria-label="이용 모드">
    <button
      type="button"
      :aria-pressed="preferences.mode === 'large'"
      @click="updatePreferences({ mode: 'large' })"
    >
      큰 글씨 모드
    </button>
    <button
      type="button"
      :aria-pressed="preferences.mode === 'voice'"
      @click="updatePreferences({ mode: 'voice' })"
    >
      음성 모드
    </button>
  </div>
</template>
