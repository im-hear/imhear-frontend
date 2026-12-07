<script setup lang="ts">
import { preferences } from '../composables/preferences'
withDefaults(
  defineProps<{
    kind: 'mic' | 'wallet' | 'news' | 'shield' | 'agent' | 'profile' | 'bell'
    size?: number
  }>(),
  { size: 88 },
)
</script>
<template>
  <span
    v-if="preferences.mode !== 'voice' || kind === 'mic'"
    class="three-d"
    :class="`three-d--${kind}`"
    :style="{ width: `${size}px`, height: `${size}px` }"
    aria-hidden="true"
  />
</template>
