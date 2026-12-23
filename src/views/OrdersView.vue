<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import OrderWorkspace from '@/features/trading/components/OrderWorkspace.vue'
const route = useRoute()
function positive(value: unknown) {
  return typeof value === 'string' && /^[1-9]\d{0,11}$/.test(value)
    ? value
    : undefined
}
const initialTerms = computed(() => {
  if (route.query.handoff !== '1' || route.query.draft !== undefined) return
  const type = route.query.orderType
  const orderType: 'MARKET' | 'LIMIT' | undefined =
    type === 'MARKET' || type === 'LIMIT' ? type : undefined
  return {
    quantity: positive(route.query.quantity) ?? '',
    orderType,
    limitPrice:
      orderType === 'LIMIT' ? positive(route.query.limitPrice) : undefined,
  }
})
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
    :initial-terms="initialTerms"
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
