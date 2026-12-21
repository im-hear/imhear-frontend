<script setup lang="ts">
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import AppIcon from '@/components/ui/AppIcon.vue'
import OperationHelpButton from '@/features/accessibility/components/OperationHelpButton.vue'
const { updatePreferences } = usePreferencesStore()
</script>
<template>
  <div class="landing page-enter">
    <div class="landing-copy">
      <h1>어떤 화면으로<br />시작할까요?</h1>
      <div class="landing-choices" role="group" aria-label="이용 모드 선택">
        <RouterLink
          to="/login"
          class="landing-mode-card"
          aria-label="큰 글씨 모드로 시작"
          aria-describedby="large-intro"
          @click="updatePreferences({ mode: 'large' })"
        >
          <img
            src="/assets/illustrations/mode-large-type-3d-384.png"
            width="144"
            height="144"
            alt=""
          />
          <strong>큰 글씨 모드</strong
          ><span id="large-intro">글자와 숫자를<br />크게 봐요.</span
          ><AppIcon name="ArrowRight" :size="22" />
        </RouterLink>
        <RouterLink
          to="/login"
          class="landing-mode-card"
          aria-label="음성 모드로 시작"
          aria-describedby="voice-intro"
          @click="updatePreferences({ mode: 'voice' })"
        >
          <img
            src="/assets/illustrations/mode-voice-ear-3d-384.png"
            width="144"
            height="144"
            alt=""
          />
          <strong>음성 모드</strong
          ><span id="voice-intro">화면과 시세를<br />소리로 들어요.</span
          ><AppIcon name="ArrowRight" :size="22" />
        </RouterLink>
      </div>
      <p class="landing-setting-note">
        <AppIcon name="SlidersHorizontal" />보기 설정에서 언제든 바꿀 수 있어요.
      </p>
      <div class="landing-secondary-actions">
        <OperationHelpButton /><RouterLink
          to="/home"
          class="button button-secondary"
          >홈으로 이동<AppIcon name="ChevronRight" :size="18"
        /></RouterLink>
      </div>
    </div>
  </div>
</template>
<style scoped>
.landing-setting-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--ink);
}
.landing-setting-note svg {
  flex: none;
}
</style>
