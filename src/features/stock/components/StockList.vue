<script setup lang="ts">
import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import { computed } from 'vue'
import { useMarketQuotes } from '@/features/stock/composables/useMarketQuotes'
import { marketQuoteNarration } from '@/features/stock/utils/quote'
import type { Stock } from '@/features/stock/types/stock.types'
import { formatTime, formatWon } from '@/utils/format'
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
  computed(() => props.items.map((item) => item.symbol)),
)
function narration(stock: Stock) {
  const entry = quotes.value[stock.symbol]
  return (
    marketQuoteNarration(entry?.quote ?? null, stock.name, entry?.error) +
    ' 종목 상세 보기'
  )
}
function sourceLabel(stock: Stock) {
  const entry = quotes.value[stock.symbol],
    quote = entry?.quote
  if (!quote) return entry?.error ? '시세 확인 불가' : '시세 확인 중'
  const stamp = quote.asOf ?? quote.receivedAt
  return `${entry?.error ? '갱신 실패 · ' : ''}${quote.sample ? '예시 · ' : isRestQuote(quote) ? `${providerName(quote.source)} 조회 · ` : quote.status === 'stale' ? `${providerName(quote.source)} 지연 · ` : quote.status === 'future' ? `${providerName(quote.source)} 시각 확인 · ` : `${providerName(quote.source)} 체결 · `}${new Date(stamp).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' })} ${formatTime(stamp)}`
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
            >{{ stock.symbol }} <span class="mobile-hide">· 코스피</span></span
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
          class="stock-source"
          :class="{
            'loading-status':
              !quotes[stock.symbol]?.quote && !quotes[stock.symbol]?.error,
          }"
          >{{ sourceLabel(stock) }}
          <span
            v-if="quotes[stock.symbol]?.quote?.source.endsWith('-rest-price')"
          >
            · 체결 시각 미제공</span
          >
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
