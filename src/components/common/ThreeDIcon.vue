<script setup lang="ts">
withDefaults(
  defineProps<{
    kind:
      | 'mic'
      | 'wallet'
      | 'news'
      | 'disclosure'
      | 'passkey'
      | 'shield'
      | 'agent'
      | 'profile'
      | 'bell'
      | 'chart'
    size?: number
  }>(),
  { size: 88 },
)
</script>
<template>
  <span
    class="three-d"
    :class="`three-d--${kind}`"
    :style="{ width: `${size}px`, height: `${size}px` }"
    aria-hidden="true"
  />
</template>
