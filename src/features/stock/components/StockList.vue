<script setup lang="ts">
import { computed } from 'vue'
import { useMarketQuotes } from '@/features/stock/composables/useMarketQuotes'
import {
  marketQuoteNarration,
  stockListNotice,
} from '@/features/stock/utils/quote'
import { onDemand, type Listing as Stock } from '../utils/stockCatalog'
import { formatWon } from '@/utils/format'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/ui/AppIcon.vue'
import StockLogo from './StockLogo.vue'
const { preferences } = usePreferencesStore()
const watchlistStore = useWatchlistStore()
const { watched } = storeToRefs(watchlistStore)
const { toggleWatch } = watchlistStore
const props = defineProps<{
  items: Stock[]
  ranked?: boolean
  watchable?: boolean
}>()
const { quotes } = useMarketQuotes(
  computed(() =>
    props.items
      .filter((item) => props.items.length === 1 || !onDemand(item.symbol))
      .map((item) => item.symbol),
  ),
)
const notices = computed(() =>
  Object.fromEntries(
    props.items.map(({ symbol }) => {
      const entry = quotes.value[symbol]
      if (onDemand(symbol) && props.items.length > 1)
        return [symbol, '상세에서 시세 조회']
      return [symbol, stockListNotice(entry?.quote ?? null, entry?.error)]
    }),
  ),
)
function narration(stock: Stock) {
  if (onDemand(stock.symbol) && props.items.length > 1)
    return stock.name + ' ' + stock.symbol + ' 상세에서 시세 조회'
  const entry = quotes.value[stock.symbol]
  return (
    marketQuoteNarration(entry?.quote ?? null, stock.name, entry?.error) +
    ' 종목 상세 보기'
  )
}
</script>
<template>
  <ul class="stock-list">
    <li v-for="(stock, index) in items" :key="stock.symbol" class="stock-row">
      <span v-if="ranked" class="rank" aria-hidden="true">{{ index + 1 }}</span>
      <RouterLink
        class="stock-link"
        :to="`/stocks/${stock.symbol}`"
        :aria-label="
          preferences.mode === 'voice' ? narration(stock) : undefined
        "
      >
        <StockLogo :stock="stock" />
        <span class="stock-identity"
          ><strong>{{ stock.name }}</strong
          ><span
            >{{ stock.symbol }}
            <span class="mobile-hide"
              >· {{ stock.market.split(' · ')[0] }}</span
            ></span
          ></span
        >
        <span class="stock-numbers">
          <strong>{{
            quotes[stock.symbol]?.quote
              ? formatWon(quotes[stock.symbol]!.quote!.price)
              : '—'
          }}</strong>
        </span>
        <span
          v-if="notices[stock.symbol]"
          class="stock-source"
          :class="{
            'loading-status':
              !quotes[stock.symbol]?.quote && !quotes[stock.symbol]?.error,
          }"
        >
          {{ notices[stock.symbol] }}
        </span>
      </RouterLink>
      <button
        v-if="watchable"
        type="button"
        class="icon-button watch-button"
        :class="{ selected: watched.includes(stock.symbol) }"
        :aria-label="`${stock.name} 관심 종목 ${watched.includes(stock.symbol) ? '해제' : '추가'}`"
        :aria-pressed="watched.includes(stock.symbol)"
        @click="toggleWatch(stock.symbol)"
      >
        <AppIcon name="Star" />
      </button>
    </li>
  </ul>
</template>
<style scoped>
.stock-source {
  grid-column: 1 / -1;
  color: var(--muted);
  font-size: 1rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
@media (width < 420px) {
  html:not([data-large-text='true']) .stock-row .stock-link {
    grid-template-columns: 30px minmax(0, 1fr);
  }
  html:not([data-large-text='true']) .stock-link .company-mark {
    display: inline-flex;
    width: 30px;
    height: 30px;
  }
  html:not([data-large-text='true']) .stock-row .stock-numbers {
    grid-column: 2;
    overflow-wrap: anywhere;
  }
  .stock-numbers strong {
    white-space: normal;
  }
}
</style>
