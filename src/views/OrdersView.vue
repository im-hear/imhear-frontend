<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import OrderWorkspace from '@/features/trading/components/OrderWorkspace.vue'
const route = useRoute()
const symbol = computed(() => String(route.params.symbol))
const side = computed(() =>
  route.query.side === 'sell'
    ? 'SELL'
    : route.query.side === 'buy'
      ? 'BUY'
      : null,
)
</script>
<template>
  <OrderWorkspace v-if="route.name === 'orders'" :key="route.fullPath" />
  <OrderWorkspace
    v-else-if="/^\d{6}$/.test(symbol) && side"
    :key="route.fullPath"
    :symbol="symbol"
    :initial-side="side"
    :resume-draft-id="
      typeof route.query.draft === 'string' ? route.query.draft : undefined
    "
  />
  <div v-else class="page empty-state">
    <h1>종목과 매매 구분을 확인해 주세요</h1>
    <RouterLink to="/search" class="button button-primary"
      >종목 검색</RouterLink
    >
  </div>
</template>
