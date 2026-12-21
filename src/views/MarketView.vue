<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { searchStocks } from '@/features/stock/utils/stockCatalog'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { storeToRefs } from 'pinia'
import StockList from '@/features/stock/components/StockList.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
const watchlistStore = useWatchlistStore()
const { watched } = storeToRefs(watchlistStore)
const route = useRoute()
const query = ref('')
watch(
  () => route.name,
  () => {
    query.value = ''
  },
)
const isWatchlist = computed(() => route.name === 'watchlist')
const results = computed(() =>
  searchStocks(query.value).filter(
    (stock) => !isWatchlist.value || watched.value.includes(stock.symbol),
  ),
)
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading">
      <h1>{{ isWatchlist ? '나의 관심 종목' : '어떤 종목을 찾으세요?' }}</h1>
      <p>
        {{
          isWatchlist
            ? '관심 있는 종목을 한곳에서 살펴보세요.'
            : '종목명이나 종목 코드로 검색해보세요.'
        }}
      </p>
    </div>
    <label class="search-field"
      ><AppIcon name="Search" /><span class="sr-only"
        >종목명 또는 종목 코드</span
      ><input
        v-model="query"
        type="search"
        placeholder="종목명 또는 종목 코드"
        autocomplete="off" /><button
        v-if="query"
        class="icon-button"
        type="button"
        aria-label="검색어 지우기"
        @click="query = ''"
      >
        <AppIcon name="X" :size="18" /></button
    ></label>
    <section class="panel">
      <div class="section-heading">
        <h2>
          {{ query ? '검색 결과' : isWatchlist ? '관심 목록' : '국내 주식' }}
        </h2>
        <span class="section-caption" role="status"
          >{{ results.length }}개</span
        >
      </div>
      <p class="section-caption">
        Spring 수집 시세 · 종목별 조회 시각을 확인해주세요.
      </p>
      <StockList :items="results" watchable />
      <div v-if="!results.length" class="empty-state">
        <ThreeDIcon kind="wallet" :size="112" />
        <h2>{{ query ? '찾는 종목이 없어요' : '관심 종목을 담아보세요' }}</h2>
        <p>
          {{
            query
              ? '이름이나 코드를 다시 확인해주세요. 현재 등록된 종목의 이름이나 코드를 검색할 수 있어요.'
              : '종목 옆 별표를 누르면 여기에 모아볼 수 있어요.'
          }}
        </p>
        <RouterLink
          v-if="isWatchlist"
          to="/search"
          class="button button-primary"
          >종목 찾아보기</RouterLink
        >
      </div>
    </section>
  </div>
</template>
