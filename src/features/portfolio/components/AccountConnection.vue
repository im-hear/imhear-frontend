<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'
defineProps<{ heading?: 'h1' | 'h2' }>()
</script>
<template>
  <section
    class="panel account-card"
    aria-labelledby="account-connection-title"
  >
    <div class="account-card-heading">
      <span class="account-card-symbol" aria-hidden="true"
        ><AppIcon name="Wallet" :size="23"
      /></span>
      <component :is="heading ?? 'h2'" id="account-connection-title"
        >내 계좌</component
      >
      <span class="badge">모의계좌 · 미연결</span>
    </div>
    <p class="account-card-description">
      계좌 이용 전 간편인증을 등록해 주세요.
    </p>
    <RouterLink to="/security" class="account-card-action"
      >간편인증 설정<AppIcon name="ChevronRight" :size="18"
    /></RouterLink>
    <p class="account-card-note">
      키움 공유 모의계좌 · 허용된 계정만 이용할 수 있어요.
    </p>
  </section>
</template>
