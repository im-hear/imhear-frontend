<script setup lang="ts">
import { inject } from 'vue'
import AppIcon from './AppIcon.vue'
import { openAccessibilityHelpKey } from '../composables/accessibilityHelp'

const openHelp = inject(openAccessibilityHelpKey)
</script>

<template>
  <button
    v-if="openHelp"
    type="button"
    class="mode-help-button"
    aria-label="조작 도움말"
    title="조작 도움말"
    aria-haspopup="dialog"
    @click="openHelp"
  >
    <AppIcon name="CircleHelp" :size="18" /><span aria-hidden="true"
      >도움말</span
    >
  </button>
</template>
