<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 32 })
// Public assets are served by URL rather than imported as source modules.
const logoSource = `${import.meta.env.BASE_URL}assets/illustrations/imhear-logo-market-bars-3d.webp`
</script>
<template>
  <img
    class="brand-mark"
    :src="logoSource"
    :width="size"
    :height="size"
    alt=""
    aria-hidden="true"
    decoding="async"
  />
</template>
