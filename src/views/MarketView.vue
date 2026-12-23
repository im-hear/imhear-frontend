<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  registerListings,
  searchStocks,
} from '@/features/stock/utils/stockCatalog'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { storeToRefs } from 'pinia'
import StockList from '@/features/stock/components/StockList.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { requestResponse } from '@/lib/http'
import type { Listing } from '@/features/stock/utils/stockCatalog'
const searchInput = ref<HTMLInputElement>()
function clearQuery() {
  query.value = ''
  searchInput.value?.focus()
}
const watchlistStore = useWatchlistStore()
const { watched } = storeToRefs(watchlistStore)
const route = useRoute()
const isWatchlist = computed(() => route.name === 'watchlist')
const query = ref('')
watch(
  () => route.name,
  () => {
    query.value = ''
  },
)
const page = ref(0)
const limit = 20
const serverItems = ref<Listing[]>([])
const serverTotal = ref(0)
const serverError = ref('')
const serverLoading = ref(false)
let searchGeneration = 0
watch(
  [query, page, () => route.name],
  async (_, __, cleanup) => {
    if (isWatchlist.value) return
    const generation = ++searchGeneration
    const controller = new AbortController()
    cleanup(() => controller.abort())
    serverLoading.value = true
    serverError.value = ''
    try {
      const params = new URLSearchParams({
        query: query.value.trim(),
        page: String(page.value),
        size: String(limit),
      })
      const response = await requestResponse(
        `/api/v1/market/stocks?${params}`,
        { signal: controller.signal },
      )
      if (!response.ok) throw new Error('종목 목록 조회 실패')
      const result = (await response.json()) as {
        items: Listing[]
        total: number
      }
      if (!Array.isArray(result.items) || !Number.isSafeInteger(result.total))
        throw new Error('종목 목록 응답 오류')
      if (generation === searchGeneration) {
        registerListings(result.items)
        serverItems.value = result.items
        serverTotal.value = result.total
      }
    } catch {
      if (generation === searchGeneration)
        serverError.value = '종목 목록을 불러오지 못했어요.'
    } finally {
      if (generation === searchGeneration) serverLoading.value = false
    }
  },
  { immediate: true },
)
watch([query, () => route.name], () => {
  page.value = 0
})
function movePage(offset: number) {
  page.value += offset
  searchInput.value?.focus()
  searchInput.value?.scrollIntoView({ block: 'center' })
}
const results = computed(() =>
  (isWatchlist.value ? searchStocks(query.value) : serverItems.value).filter(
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
    <div class="search-field">
      <AppIcon name="Search" />
      <input
        ref="searchInput"
        v-model="query"
        type="search"
        aria-label="종목명 또는 종목 코드"
        placeholder="종목명 또는 종목 코드"
        autocomplete="off"
      />
      <button
        v-if="query"
        class="icon-button"
        type="button"
        aria-label="검색어 지우기"
        @click="clearQuery"
      >
        <AppIcon name="X" />
      </button>
    </div>
    <section class="panel">
      <div class="section-heading">
        <h2>
          {{ query ? '검색 결과' : isWatchlist ? '관심 목록' : '국내 주식' }}
        </h2>
        <span class="badge" role="status" aria-atomic="true"
          ><span class="sr-only"
            >{{
              query ? '검색 결과' : isWatchlist ? '관심 종목' : '국내 주식'
            }} </span
          >{{ isWatchlist ? results.length : serverTotal }}개</span
        >
      </div>
      <StockList
        :items="
          isWatchlist
            ? results.slice(page * limit, (page + 1) * limit)
            : results
        "
        watchable
      />
      <p v-if="!isWatchlist && serverLoading" role="status">
        종목을 불러오는 중이에요.
      </p>
      <p v-if="!isWatchlist && serverError" role="alert">{{ serverError }}</p>
      <nav
        v-if="(isWatchlist ? results.length : serverTotal) > limit"
        class="listing-pages"
        aria-label="검색 결과 페이지"
      >
        <button type="button" :disabled="page === 0" @click="movePage(-1)">
          이전
        </button>
        <span
          >{{ page + 1 }} /
          {{
            Math.ceil((isWatchlist ? results.length : serverTotal) / limit)
          }}</span
        >
        <button
          type="button"
          :disabled="
            (page + 1) * limit >= (isWatchlist ? results.length : serverTotal)
          "
          @click="movePage(1)"
        >
          다음
        </button>
      </nav>
      <div
        v-if="!results.length && !serverLoading && !serverError"
        class="empty-state"
      >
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

<style scoped>
.search-field input {
  min-width: 0;
}
.search-field button {
  flex-shrink: 0;
}
</style>

<style scoped>
.listing-pages {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
}
.listing-pages button {
  min-height: 44px;
  padding: 0 1rem;
  font-weight: 700;
  color: inherit;
}
.listing-pages button:disabled {
  opacity: 0.45;
}
</style>
