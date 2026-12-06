<script setup lang="ts">
import AppIcon from './AppIcon.vue'
defineProps<{ heading?: 'h1' | 'h2' }>()
</script>
<template>
  <section class="panel" aria-labelledby="account-connection-title">
    <div class="section-heading">
      <component :is="heading ?? 'h2'" id="account-connection-title"
        >KIS 모의계좌 연결 준비 중</component
      >
      <span class="badge">미연결</span>
    </div>
    <p>잔액과 보유 종목은 계좌 연결 후 확인할 수 있어요.</p>
    <p class="section-caption">
      ImHear는 허용된 사용자가 하나의 KIS 모의계좌를 함께 사용하는 방식이에요.
      개인별 가상 자금을 발급하거나 재설정하지 않아요.
    </p>
    <RouterLink to="/profile" class="button button-secondary"
      ><AppIcon name="UserRound" />내 프로필 확인</RouterLink
    >
    <p class="fine-print">
      계좌 조회·주문 권한 연결은 준비 중이에요. 가입만으로 공유 계좌에 접근할 수
      없어요.
    </p>
  </section>
</template>

