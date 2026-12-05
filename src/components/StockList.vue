<script setup lang="ts">
import type { Stock } from '../domain/market'
import { formatTime, formatWon } from '../domain/finance'
import { preferences } from '../composables/preferences'
import { watched, toggleWatch } from '../composables/watchlist'
import AppIcon from './AppIcon.vue'
defineProps<{ items: Stock[]; ranked?: boolean; watchable?: boolean }>()
</script>
<template>
  <ul class="stock-list">
    <li v-for="(stock, index) in items" :key="stock.symbol" class="stock-row">
      <span v-if="ranked" class="rank" aria-hidden="true">{{ index + 1 }}</span>
      <RouterLink
        class="stock-link"
        :to="`/stocks/${stock.symbol}`"
        :aria-label="
          preferences.mode === 'voice'
            ? `${stock.name}, 예시 시세 ${formatWon(stock.price)}, ${stock.direction === 'up' ? '상승' : '하락'} ${stock.changeRate.replace('-', '')}%, 12월 1일 ${formatTime(stock.asOf)} 기준. 종목 상세 보기`
            : undefined
        "
      >
        <span
          class="company-mark"
          :style="{ backgroundColor: stock.color }"
          aria-hidden="true"
          >{{ stock.initial }}</span
        >
        <span class="stock-identity"
          ><strong>{{ stock.name }}</strong
          ><span
            >{{ stock.symbol }} <span class="mobile-hide">· 코스피</span></span
          ></span
        >
        <span class="stock-numbers"
          ><strong>{{ formatWon(stock.price) }}</strong
          ><span :class="`price-${stock.direction}`"
            >{{
              stock.direction === 'up'
                ? '상승 +'
                : stock.direction === 'down'
                  ? '하락 '
                  : '보합 '
            }}{{ stock.changeRate }}%</span
          ></span
        >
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
