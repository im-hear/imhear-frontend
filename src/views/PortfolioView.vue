<script setup lang="ts">
import AccountConnection from '@/features/portfolio/components/AccountConnection.vue'
import HoldingsList from '@/features/portfolio/components/HoldingsList.vue'
import AccountTime from '@/features/portfolio/components/AccountTime.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading"><h1>내 자산</h1></div>
    <AccountConnection v-slot="{ positions, error }">
      <section class="panel" aria-labelledby="positions-title">
        <div class="section-heading">
          <h2 id="positions-title">
            보유 종목<span v-if="positions">
              {{ positions.holdings.length }}개</span
            >
          </h2>
          <AccountTime v-if="positions" :value="positions.fetchedAt" />
        </div>
        <HoldingsList v-if="positions" :holdings="positions.holdings" />
        <p v-else role="status">
          {{ error || '보유 종목을 불러오고 있어요.' }}
        </p>
      </section>
    </AccountConnection>
    <RouterLink class="setting-link panel" to="/orders"
      >주문·체결 내역 <AppIcon name="ChevronRight"
    /></RouterLink>
  </div>
</template>
