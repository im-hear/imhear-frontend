<script setup lang="ts">
import { computed } from 'vue'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { useToastStore } from '@/stores/toast'
import { speak } from '@/features/accessibility/stores/audio'
const { preferences, updatePreferences } = usePreferencesStore()
const { showToast } = useToastStore()

const steps = [
  { value: 1, label: '기본', percent: '100' },
  { value: 1.125, label: '조금 크게', percent: '112.5' },
  { value: 1.25, label: '크게', percent: '125' },
  { value: 1.5, label: '더 크게', percent: '150' },
  { value: 2, label: '아주 크게', percent: '200' },
] as const
const selected = computed(
  () => steps.find((step) => step.value === preferences.fontScale) ?? steps[0],
)
function apply(step: (typeof steps)[number]) {
  updatePreferences({ fontScale: step.value })
  showToast(`글자 크기를 ${step.percent}%로 변경했어요.`, {
    title: '보기 설정',
    icon: 'Settings',
  })
  if (
    preferences.mode === 'voice' &&
    preferences.focusSpeech &&
    !preferences.screenReader
  )
    speak(`글자 크기 ${step.percent}퍼센트를 적용했어요.`)
}
</script>
<template>
  <div class="font-scale-control">
    <div class="font-scale-label">
      <span id="font-scale-label">화면 글자 크기</span>
      <output class="font-scale-current" aria-live="polite" aria-atomic="true"
        >{{ selected.label }} · {{ selected.percent }}%</output
      >
    </div>
    <div
      class="font-size-points"
      role="group"
      aria-labelledby="font-scale-label"
      aria-describedby="font-scale-help"
    >
      <button
        v-for="(step, index) in steps"
        :key="step.value"
        type="button"
        :aria-label="`${step.label}, ${step.percent}퍼센트`"
        :aria-pressed="preferences.fontScale === step.value"
        @click="apply(step)"
      >
        <span aria-hidden="true">{{ index + 1 }}</span>
      </button>
    </div>
    <div class="font-scale-limits" aria-hidden="true">
      <span>100%</span><span>200%</span>
    </div>
    <p id="font-scale-help" class="fine-print">
      Tab으로 단계 이동, Enter로 적용해요. 터치로도 선택할 수 있어요.
    </p>
  </div>
</template>
