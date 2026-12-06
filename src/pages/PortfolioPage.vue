<script setup lang="ts">
import AccountConnection from '../components/AccountConnection.vue'
import AppIcon from '../components/AppIcon.vue'
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading">
      <h1>내 모의자산</h1>
      <p>KIS 모의계좌의 자산과 주문 내역을 확인하는 곳이에요.</p>
    </div>
    <AccountConnection />
    <RouterLink class="setting-link panel" to="/orders"
      >주문·체결 내역 <AppIcon name="ChevronRight"
    /></RouterLink>
  </div>
</template>
