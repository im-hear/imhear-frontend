<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { findStock } from '@/features/stock/utils/stockCatalog'
import OrderTicket from '@/features/trading/components/OrderTicket.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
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
  <div v-if="route.name === 'orders'" class="page">
    <div class="page-heading">
      <h1>주문·체결 내역</h1>
    </div>
    <section class="panel empty-state">
      <ThreeDIcon kind="wallet" :size="136" />
      <h2>아직 연결된 거래 내역이 없어요</h2>
      <p>초안을 만들어도 주문·체결 내역에 추가되지 않아요.</p>
      <RouterLink to="/search" class="button button-primary"
        >종목 살펴보기</RouterLink
      >
    </section>
  </div>

  <div v-else-if="/^\d{6}$/.test(symbol) && side" class="page order-page">
    <RouterLink :to="'/stocks/' + symbol" class="back-link"
      ><AppIcon name="ArrowLeft" :size="20" />종목으로 돌아가기</RouterLink
    >
    <div class="page-heading">
      <h1>{{ findStock(symbol)?.name ?? '종목' }} {{ symbol }}</h1>
      <span class="badge">키움 모의</span>
    </div>
    <p class="section-caption">
      초안만 만들어요. 주문은 전송되지 않고 현금이나 주식도 예약되지 않아요.
    </p>
    <OrderTicket :key="route.fullPath" :symbol="symbol" :initial-side="side" />
  </div>
  <div v-else class="page empty-state">
    <h1>종목과 매매 구분을 확인해 주세요</h1>
    <RouterLink to="/search" class="button button-primary"
      >종목 검색</RouterLink
    >
  </div>
</template>
