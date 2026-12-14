<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useDocuments } from '../composables/documents'
import type { DocumentKind } from '../api/documents'
import { findStock } from '../domain/market'
import AppIcon from './AppIcon.vue'
const props = defineProps<{ symbol: string; kind: DocumentKind }>()
const {
  items,
  error,
  loading,
  loadingMore,
  busy,
  online,
  nextCursor,
  refresh,
  loadMore,
} = useDocuments(toRef(props, 'symbol'), toRef(props, 'kind'))
const typeLabel = computed(() => (props.kind === 'news' ? '뉴스' : '공시'))
const company = computed(
  () =>
    items.value[0]?.companyName ||
    findStock(props.symbol)?.name ||
    props.symbol,
)
const formatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
function timestamp(value: string) {
  return formatter.format(new Date(value)) + ' KST'
}
function calendar(value: string) {
  return value.split('-').map(Number).join('. ') + '.'
}
const status = computed(() =>
  loading.value
    ? '자료를 불러오고 있어요.'
    : loadingMore.value
      ? '다음 자료를 불러오고 있어요.'
      : error.value ||
        (items.value.length
          ? typeLabel.value + ' ' + items.value.length + '개를 불러왔어요.'
          : '수집된 ' + typeLabel.value + '가 없어요.'),
)
</script>
<template>
  <section class="document-feed" :aria-label="company + ' ' + typeLabel">
    <div class="section-heading document-heading">
      <h2>{{ company }} {{ typeLabel }}</h2>
      <button class="text-button" :disabled="busy || !online" @click="refresh">
        새로고침
      </button>
    </div>
    <p class="section-caption document-status" role="status" aria-atomic="true">
      {{ status }}
    </p>
    <ul v-if="items.length" class="document-list" :aria-busy="busy">
      <li v-for="item in items" :key="item.id" class="document-row">
        <article>
          <div class="document-byline section-caption">
            <span>{{ item.kind === 'news' ? '네이버 검색' : 'DART' }}</span>
            <time v-if="item.kind === 'news'" :datetime="item.publishedAt">{{
              timestamp(item.publishedAt)
            }}</time>
            <time v-else :datetime="item.publishedDate">{{
              calendar(item.publishedDate)
            }}</time>
          </div>
          <h3>
            <a
              :href="item.originalUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="document-original"
            >
              {{ item.title }} <AppIcon name="ArrowUpRight" :size="17" />
              <span class="sr-only">원문 · 새 창</span>
            </a>
          </h3>
          <template v-if="item.kind === 'news' && item.summary">
            <span class="document-summary-label section-caption"
              >검색 설명</span
            >
            <p class="document-summary">{{ item.summary }}</p>
          </template>
          <span class="sr-only"
            >마지막 수집 {{ timestamp(item.collectedAt) }}</span
          >
        </article>
      </li>
    </ul>
    <div class="document-actions">
      <button
        v-if="error"
        class="button button-secondary"
        :disabled="busy || !online"
        @click="items.length && nextCursor ? loadMore() : refresh()"
      >
        다시 시도
      </button>
      <button
        v-else-if="nextCursor"
        class="button button-secondary"
        :disabled="busy"
        @click="loadMore"
      >
        {{ loadingMore ? '불러오는 중' : '더 보기' }}
      </button>
    </div>
  </section>
</template>
<style scoped>
.document-feed {
  min-width: 0;
}
.document-heading {
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}
.document-heading h2 {
  overflow-wrap: anywhere;
  flex: 1;
  min-width: 120px;
}
.document-heading .text-button {
  min-height: 48px;
  padding: 8px;
}
.document-status {
  margin: 12px 0 20px;
  line-height: 1.7;
}
.document-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.document-row {
  padding: 22px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.document-row:first-child {
  padding-top: 0;
}
.document-byline {
  display: flex;
  gap: 8px 16px;
  flex-wrap: wrap;
  line-height: 1.65;
}
.document-row h3 {
  font-size: 1.125rem;
  line-height: 1.65;
  margin: 10px 0;
}
.document-original {
  display: block;
  min-height: 48px;
  padding: 6px 0;
  color: var(--ink);
}
.document-original:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.document-original svg {
  display: inline;
  vertical-align: middle;
  margin-left: 4px;
}
.document-summary-label {
  display: block;
  margin: 12px 0 4px;
}
.document-summary {
  font-size: 1rem;
  line-height: 1.8;
  margin: 0;
}
.document-actions {
  display: grid;
  gap: 12px;
  margin-top: 20px;
}
</style>
