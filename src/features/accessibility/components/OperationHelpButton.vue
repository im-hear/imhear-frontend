<script setup lang="ts">
import { inject } from 'vue'
import { openAccessibilityHelpKey } from '@/features/accessibility/constants/help'

const openHelp = inject(openAccessibilityHelpKey)
const helpIcon = `${import.meta.env.BASE_URL}assets/illustrations/help-3d.svg`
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
    <img :src="helpIcon" alt="" width="24" height="24" />
    <span aria-hidden="true">도움말</span>
  </button>
</template>
