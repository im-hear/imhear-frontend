<script setup lang="ts">
import { useMarketBoard } from '../composables/useMarketBoard'
import { getIndices, stamp, percent } from '../api/board'
const { data, failed } = useMarketBoard(getIndices, 30000)
</script>
<template>
  <section class="panel market-overview" aria-labelledby="overview-title">
    <div class="section-heading"><h2 id="overview-title">시장 한눈에</h2></div>
    <p v-if="failed" role="status">
      {{
        data ? '지수 갱신 실패 · 마지막 조회 값' : '지수를 불러오지 못했어요.'
      }}
    </p>
    <p v-else-if="!data" role="status" class="loading-status">지수 조회 중…</p>
    <div class="indices">
      <div v-for="entry in data" :key="entry.name">
        <span>{{ entry.name }}</span>
        <strong>{{
          entry.value.toLocaleString('ko-KR', { minimumFractionDigits: 2 })
        }}</strong>
        <b :class="{ 'price-up': entry.rate > 0, 'price-down': entry.rate < 0 }"
          >{{ percent(entry.rate) }}%</b
        >
        <time :datetime="entry.asOf">{{ stamp(Date.parse(entry.asOf)) }}</time>
      </div>
    </div>
  </section>
</template>
<style scoped>
.indices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
  gap: 16px;
  overflow-wrap: anywhere;
}
.indices div {
  display: grid;
  font-variant-numeric: tabular-nums;
}
strong {
  font-size: 1.35rem;
}
time {
  font-size: 0.875rem;
  color: var(--muted);
}
</style>
