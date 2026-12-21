<script setup lang="ts">
import { computed, toRef } from 'vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { findStock } from '@/features/stock/utils/stockCatalog'
import { useDocuments } from '../composables/useDocuments'
import type { DocumentKind } from '../api/documents.api'
import { companyHeadlines } from '../utils/companyHeadlines'
import DocumentReader from './DocumentReader.vue'
const props = defineProps<{ symbol: string; kind: DocumentKind }>()
const {
  items: results,
  online,
  loading,
  error,
  refresh,
} = useDocuments(
  toRef(props, 'symbol'),
  toRef(props, 'kind'),
  props.kind === 'news' ? 100 : 3,
)
const items = computed(() =>
  props.kind === 'news'
    ? companyHeadlines(results.value, props.symbol).slice(0, 3)
    : results.value,
)
const label = computed(() => (props.kind === 'news' ? '뉴스' : '공시'))
const heading = computed(
  () => (findStock(props.symbol)?.name ?? props.symbol) + ' ' + label.value,
)
const time = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
</script>
<template>
  <section :aria-label="heading" :aria-busy="loading">
    <div class="heading">
      <h3>
        <ThreeDIcon
          :kind="kind === 'news' ? 'news' : 'disclosure'"
          :size="52"
        />{{ label }}
      </h3>
      <DocumentReader :items="items" :heading="heading" />
      <button
        :disabled="loading || !online"
        :aria-label="heading + ' 새로고침'"
        @click="refresh"
      >
        <AppIcon name="RefreshCw" :size="18" />
      </button>
    </div>
    <p class="criteria">
      {{
        kind === 'news'
          ? '최근 검색 결과 100건 중 제목에 기업명·약칭이 있는 기사'
          : '금융감독원 전자공시 · 접수일 기준'
      }}
    </p>
    <p v-if="!online || loading || error || !items.length" role="status">
      {{
        !online
          ? '오프라인이에요.'
          : loading
            ? '불러오는 중…'
            : error ||
              (kind === 'news'
                ? '최근 검색 결과에 제목이 일치하는 기사가 없어요.'
                : '수집된 공시가 없어요.')
      }}
    </p>
    <ul v-if="items.length">
      <li v-for="item in items" :key="item.id">
        <a :href="item.originalUrl" target="_blank" rel="noopener noreferrer">
          <span v-if="item.kind === 'news'" class="byline"
            >네이버 검색 ·
            <time :datetime="item.publishedAt"
              >{{ time.format(Date.parse(item.publishedAt)) }} KST</time
            ></span
          >
          <span v-else class="byline"
            >DART ·
            <time :datetime="item.publishedDate">{{
              item.publishedDate
            }}</time></span
          >
          <span class="headline"
            >{{ item.title }} <AppIcon name="ArrowUpRight" :size="16" /><span
              class="sr-only"
            >
              원문 새 창</span
            ></span
          >
        </a>
      </li>
    </ul>
    <RouterLink
      class="more"
      :to="{ path: '/news', query: { symbol, type: kind } }"
      >{{ label }} 더 보기<AppIcon name="ChevronRight" :size="16"
    /></RouterLink>
  </section>
</template>
<style scoped>
section {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}
.heading {
  flex-wrap: wrap;
}
.heading,
.more,
button {
  display: flex;
  align-items: center;
  gap: 6px;
}
h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 auto 0 0;
  font-size: 1.2rem;
}
button {
  min-height: 44px;
  min-width: 44px;
  justify-content: center;
  border: 0;
  background: none;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0 0 8px;
}
li {
  border-top: 1px solid var(--line);
}
li a {
  display: block;
  padding: 14px 0;
}
li a:hover .headline {
  text-decoration: underline;
}
.byline {
  display: block;
  font-size: 0.9rem;
  color: var(--muted);
  margin-bottom: 4px;
}
.criteria {
  margin: 0 0 12px;
  color: var(--muted);
  font-size: 0.9rem;
}
.headline {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  align-items: baseline;
  font-size: 1.0625rem;
  font-weight: 600;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
.more {
  min-height: 44px;
  justify-content: center;
  margin-top: auto;
  background: var(--soft);
  border-radius: 12px;
  font-weight: 600;
  color: var(--focus);
}
</style>
