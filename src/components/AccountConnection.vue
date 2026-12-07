<script setup lang="ts">
import AppIcon from './AppIcon.vue'
defineProps<{ heading?: 'h1' | 'h2' }>()
</script>
<template>
  <section class="panel" aria-labelledby="account-connection-title">
    <div class="section-heading">
      <component :is="heading ?? 'h2'" id="account-connection-title"
        >내 계좌</component
      >
      <span class="badge">모의계좌 · 미연결</span>
    </div>
    <p>계좌를 연결하면 잔액과 보유 종목을 확인할 수 있어요.</p>
    <RouterLink to="/profile" class="button button-secondary"
      ><AppIcon name="UserRound" />계정 관리</RouterLink
    >
    <details class="account-help">
      <summary>계좌 이용 안내</summary>
      <p class="fine-print">
        개발 환경에서는 키움 공유 모의계좌를 사용해요. 허용된 사용자만
        조회·주문할 수 있으며, 현재는 연결 전이에요.
      </p>
    </details>
  </section>
</template>
