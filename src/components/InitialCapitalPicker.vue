<script setup lang="ts">
const value = defineModel<number | null>({ required: true })
withDefaults(defineProps<{ invalid?: boolean }>(), { invalid: false })
const choices = [
  { value: 5000000, label: '500만원', spoken: '500만 원', won: '5,000,000원' },
  {
    value: 10000000,
    label: '1,000만원',
    spoken: '1,000만 원',
    won: '10,000,000원',
  },
  {
    value: 50000000,
    label: '5,000만원',
    spoken: '5,000만 원',
    won: '50,000,000원',
  },
  { value: 100000000, label: '1억원', spoken: '1억 원', won: '100,000,000원' },
] as const
</script>

<template>
  <fieldset
    class="initial-capital"
    :aria-describedby="invalid ? 'capital-hint capital-error' : 'capital-hint'"
  >
    <legend>시작할 모의투자 자금</legend>
    <p id="capital-hint">
      연습에 쓸 가상 자금이에요. 실제 입금은 필요하지 않아요. 원하는 금액을 하나
      골라주세요.
    </p>
    <div class="capital-options">
      <label
        v-for="choice in choices"
        :key="choice.value"
        class="capital-option"
        :class="{ 'is-selected': value === choice.value }"
      >
        <input
          v-model="value"
          type="radio"
          name="initial-capital"
          form="auth-form"
          :value="choice.value"
          :aria-label="choice.spoken"
          :aria-invalid="invalid"
          :aria-describedby="
            invalid ? 'capital-hint capital-error' : 'capital-hint'
          "
          required
        />
        <span class="capital-amount" aria-hidden="true"
          ><strong>{{ choice.label }}</strong
          ><span>{{ choice.won }}</span></span
        >
      </label>
    </div>
    <p v-if="invalid" id="capital-error" class="error-text" role="alert">
      시작할 모의투자 자금을 선택해주세요.
    </p>
    <p class="fine-print">
      회원가입 미리보기예요. 현재 선택으로 계좌나 모의자금이 생성되지는 않아요.
    </p>
  </fieldset>
</template>
