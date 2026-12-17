<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../../../components/AppIcon.vue'
const value = defineModel<string>({ required: true })
withDefaults(
  defineProps<{
    id: string
    label?: string
    autocomplete?: 'current-password' | 'new-password'
    invalid?: boolean
    describedBy?: string
    disabled?: boolean
  }>(),
  {
    label: '비밀번호',
    autocomplete: 'current-password',
    invalid: false,
    describedBy: undefined,
    disabled: false,
  },
)
const visible = ref(false)
</script>
<template>
  <label class="form-field" :for="id"
    ><span>{{ label }}</span>
    <span class="auth-password-control"
      ><input
        :id="id"
        v-model="value"
        :type="visible ? 'text' : 'password'"
        :autocomplete="autocomplete"
        maxlength="128"
        required
        :disabled="disabled"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        data-read-exclude
        spellcheck="false"
        autocapitalize="none"
      />
      <button
        class="icon-button"
        type="button"
        :aria-label="visible ? '비밀번호 숨기기' : '비밀번호 보기'"
        :aria-pressed="visible"
        :disabled="disabled"
        @click="visible = !visible"
      >
        <AppIcon :name="visible ? 'EyeOff' : 'Eye'" :size="22" />
      </button>
    </span>
  </label>
</template>
