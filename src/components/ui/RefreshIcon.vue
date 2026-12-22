<script setup lang="ts">
import { RotateCw } from '@lucide/vue'

defineProps<{ spinning?: boolean }>()
</script>

<template>
  <span class="refresh-icon" aria-hidden="true">
    <RotateCw :size="20" :class="{ spinning }" />
  </span>
</template>

<style scoped>
.refresh-icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--blue-soft);
  color: var(--focus);
}
</style>
