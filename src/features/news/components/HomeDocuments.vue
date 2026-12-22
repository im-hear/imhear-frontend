<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { stocks } from '@/features/stock/utils/stockCatalog'
import StockLogo from '@/features/stock/components/StockLogo.vue'
import { Clock3 } from '@lucide/vue'
import DocumentPreview from './DocumentPreview.vue'

const watchlist = useWatchlistStore()
const favorites = computed(() =>
  stocks.filter((s) => watchlist.watched.includes(s.symbol)),
)
const companies = computed(() =>
  favorites.value.length ? favorites.value : stocks,
)
const symbol = ref(companies.value[0]!.symbol)
const selection = computed(
  () => symbol.value || companies.value.map((s) => s.symbol),
)
watch(companies, (list) => {
  if (symbol.value && !list.some((stock) => stock.symbol === symbol.value))
    symbol.value = list[0]!.symbol
})
</script>

<template>
  <section class="panel news-panel" aria-labelledby="news-title">
    <div class="section-heading">
      <h2 id="news-title">
        {{ favorites.length ? '관심종목' : '종목별' }} 뉴스·공시
      </h2>
    </div>
    <div role="group" aria-label="소식 볼 종목" class="companies">
      <button type="button" :aria-pressed="!symbol" @click="symbol = ''">
        <Clock3 :size="20" aria-hidden="true" />최신
      </button>
      <button
        v-for="stock in companies"
        :key="stock.symbol"
        type="button"
        :aria-pressed="symbol === stock.symbol"
        @click="symbol = stock.symbol"
      >
        <StockLogo :stock="stock" :size="24" />{{ stock.name }}
      </button>
    </div>
    <div class="previews">
      <DocumentPreview :symbol="selection" kind="news" />
      <DocumentPreview :symbol="selection" kind="disclosures" />
    </div>
  </section>
</template>

<style scoped>
.companies {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
button {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--soft);
  border: 1px solid transparent;
  border-radius: 22px;
  padding: 8px 14px;
  min-height: 44px;
  font-size: 1rem;
  font-weight: 600;
}
button[aria-pressed='true'] {
  border-color: var(--focus);
  background: var(--blue-soft);
  color: var(--focus);
}
.previews {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
  gap: 20px 36px;
}
.news-panel {
  overflow-wrap: anywhere;
}
</style>
