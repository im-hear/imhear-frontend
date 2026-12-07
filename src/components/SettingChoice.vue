<script setup lang="ts">
withDefaults(
  defineProps<{
    value: boolean
    labelledby: string
    enabledLabel?: string
    disabledLabel?: string
    disabled?: boolean
  }>(),
  { enabledLabel: '켜기', disabledLabel: '끄기', disabled: false },
)
defineEmits<{ change: [value: boolean] }>()
</script>
<template>
  <div class="setting-choice" role="group" :aria-labelledby="labelledby">
    <button
      type="button"
      :aria-pressed="value"
      :disabled="disabled"
      @click="!value && $emit('change', true)"
    >
      {{ enabledLabel }}
    </button>
    <button
      type="button"
      :aria-pressed="!value"
      :disabled="disabled"
      @click="value && $emit('change', false)"
    >
      {{ disabledLabel }}
    </button>
  </div>
</template>
