<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'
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
      <span>{{ enabledLabel }}</span><AppIcon
        name="Check"
        :size="16"
        class="choice-check"
      />
    </button>
    <button
      type="button"
      :aria-pressed="!value"
      :disabled="disabled"
      @click="value && $emit('change', false)"
    >
      <span>{{ disabledLabel }}</span><AppIcon
        name="Check"
        :size="16"
        class="choice-check"
      />
    </button>
  </div>
</template>
