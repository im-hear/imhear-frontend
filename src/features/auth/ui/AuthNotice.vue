<script setup lang="ts">
import AppIcon from '../../../components/AppIcon.vue'
withDefaults(
  defineProps<{
    kind?: 'error' | 'info' | 'success'
    title?: string
    message: string
  }>(),
  { kind: 'info', title: '' },
)
</script>
<template>
  <div
    class="auth-notice"
    :class="`auth-notice--${kind}`"
    :role="kind === 'error' ? 'alert' : 'status'"
    :aria-live="kind === 'error' ? 'assertive' : 'polite'"
    aria-atomic="true"
  >
    <span class="auth-notice-icon" aria-hidden="true"
      ><AppIcon
        :name="
          kind === 'error'
            ? 'CircleAlert'
            : kind === 'success'
              ? 'Check'
              : 'Mail'
        "
        :size="22"
    /></span>
    <div>
      <strong v-if="title">{{ title }}</strong>
      <p>{{ message }}</p>
    </div>
  </div>
</template>
