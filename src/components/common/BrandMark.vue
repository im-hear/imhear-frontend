<script setup lang="ts">
withDefaults(defineProps<{ size?: number; lockup?: boolean }>(), {
  size: 32,
  lockup: false,
})
// Public assets are served by URL rather than imported as source modules.
const logoSource = `${import.meta.env.BASE_URL}assets/illustrations/imhear-logo-compact-3d.webp`
</script>
<template>
  <span v-if="lockup" class="brand-lockup" aria-hidden="true">
    <img
      class="brand-mark"
      :src="logoSource"
      :width="size"
      :height="size"
      alt=""
      decoding="async"
    />
    <span class="brand-wordmark">I'm Hear</span>
  </span>
  <img
    v-else
    class="brand-mark"
    :src="logoSource"
    :width="size"
    :height="size"
    alt=""
    aria-hidden="true"
    decoding="async"
  />
</template>
