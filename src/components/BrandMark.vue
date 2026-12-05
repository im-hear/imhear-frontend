<script setup lang="ts">
withDefaults(defineProps<{ size?: number; lockup?: boolean }>(), {
  size: 32,
  lockup: false,
})
// Public assets are served by URL rather than imported as source modules.
const logoSource = `${import.meta.env.BASE_URL}assets/illustrations/imhear-logo-market-bars-3d.webp`
const wordmarkSource = `${import.meta.env.BASE_URL}assets/illustrations/imhear-logo-wordmark-3d.webp`
</script>
<template>
  <img
    class="brand-mark"
    :class="{ 'brand-mark--lockup': lockup }"
    :src="lockup ? wordmarkSource : logoSource"
    :width="lockup ? 88 : size"
    :height="size"
    alt=""
    aria-hidden="true"
    decoding="async"
  />
</template>
