<script setup lang="ts">
import { updatePreferences } from '../composables/preferences'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import AppIcon from '../components/AppIcon.vue'
import OperationHelpButton from '../components/OperationHelpButton.vue'
</script>
<template>
  <div class="landing page-enter">
    <div class="landing-copy">
      <h1>투자를 만나는<br />나만의 방식</h1>
      <p class="lead">
        눈으로 살펴보고, 귀로 이해하고.<br />내가 편한 방법으로 투자를 연습해요.
      </p>
      <ThreeDIcon class="landing-mic" kind="mic" :size="220" />
      <h2>어떤 방식이 편한가요?</h2>
      <p>같은 정보, 같은 기능.<br />선택은 언제든 바꿀 수 있어요.</p>
      <div class="landing-choices">
        <RouterLink
          to="/setup"
          class="button button-secondary"
          @click="updatePreferences({ mode: 'large' })"
          ><AppIcon name="Search" />큰 글씨 모드로 시작<AppIcon
            name="ArrowRight"
        /></RouterLink>
        <div class="landing-voice-choice">
          <RouterLink
            to="/setup"
            class="button button-primary"
            @click="updatePreferences({ mode: 'voice' })"
            ><AppIcon name="AudioLines" />음성 모드로 시작<AppIcon
              name="ArrowRight" /></RouterLink
          ><OperationHelpButton />
        </div>
      </div>
      <RouterLink to="/home" class="text-button"
        >먼저 둘러볼게요 <AppIcon name="ChevronRight" :size="18"
      /></RouterLink>
    </div>
    <div class="landing-notes">
      <div>
        <AppIcon name="ShieldCheck" />
        <h2>내 판단으로, 안전하게</h2>
        <p>주문은 내용을 확인하고<br />직접 승인할 때만 진행해요.</p>
      </div>
      <div>
        <AppIcon name="Volume2" />
        <h2>정보를 놓치지 않도록</h2>
        <p>가격과 기준 시각, 변화를<br />글과 음성으로 함께 확인해요.</p>
      </div>
    </div>
    <p class="fine-print">
      현재는 예시 데이터로 둘러보는 화면이에요. 실제 금융 거래는 발생하지
      않아요.
    </p>
  </div>
</template>
