<script setup lang="ts">
import AccountConnection from '@/features/portfolio/components/AccountConnection.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading">
      <h1>내 자산</h1>
    </div>
    <AccountConnection />
    <RouterLink class="setting-link panel" to="/orders"
      >주문·체결 내역 <AppIcon name="ChevronRight"
    /></RouterLink>
  </div>
</template>
