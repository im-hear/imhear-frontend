<script setup lang="ts">
import RefreshIcon from '@/components/ui/RefreshIcon.vue'
import { computed, toRef, ref, watch } from 'vue'
import { useDocuments } from '@/features/news/composables/useDocuments'
import type { DocumentKind } from '@/features/news/api/documents.api'
import { findStock } from '@/features/stock/utils/stockCatalog'
import DocumentReader from './DocumentReader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
const props = defineProps<{ symbol: string; kind: DocumentKind }>()
const {
  items,
  error,
  loading,
  loadingMore,
  busy,
  online,
  nextCursor,
  failedAction,
  restartRequired,
  refresh,
  loadMore,
  retry,
} = useDocuments(toRef(props, 'symbol'), toRef(props, 'kind'))
defineExpose({ refresh })
const footerShown = ref(false)
const feedElement = ref<HTMLElement | null>(null)
watch(
  [nextCursor, error, failedAction],
  () => {
    if (nextCursor.value || error.value || failedAction.value)
      footerShown.value = true
  },
  { immediate: true },
)
function activateAction() {
  if (busy.value || !online.value) return
  if (failedAction.value) void retry()
  else if (nextCursor.value) void loadMore()
  else if (items.value.length) {
    const first =
      feedElement.value?.querySelector<HTMLAnchorElement>('.document-original')
    first?.scrollIntoView({ block: 'center' })
    first?.focus({ preventScroll: true })
  } else void refresh()
}
const actionLabel = computed(() =>
  busy.value
    ? '불러오는 중'
    : restartRequired.value
      ? '처음부터 불러오기'
      : failedAction.value
        ? '다시 시도'
        : nextCursor.value
          ? '더 보기'
          : items.value.length
            ? '목록 처음으로'
            : '다시 불러오기',
)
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
  !online.value
    ? '오프라인이에요. 연결 후 다시 확인해주세요.'
    : loading.value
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
  <section
    ref="feedElement"
    class="document-feed"
    :aria-label="company + ' ' + typeLabel"
  >
    <div class="section-heading document-heading">
      <h2>{{ company }} {{ typeLabel }}</h2>
      <DocumentReader :items="items" :heading="company + ' ' + typeLabel" />
      <button
        type="button"
        class="refresh-action"
        aria-label="새로고침"
        title="새로고침"
        :aria-disabled="busy || !online"
        @click="!busy && online && refresh()"
      >
        <RefreshIcon :spinning="busy" />
      </button>
    </div>
    <p
      class="section-caption document-status"
      :class="{ 'loading-status': online && busy }"
      role="status"
      aria-atomic="true"
    >
      <AppIcon
        v-if="!online || !busy"
        :name="error || !online ? 'CircleAlert' : 'Newspaper'"
      />
      <span>{{ status }}</span>
    </p>
    <p v-if="kind === 'news' && items.length" class="section-caption">
      네이버 검색 결과에는 기업명이 본문에만 나오거나 관련성이 낮은 기사도
      포함될 수 있어요.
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
              {{ item.title }}
              <span class="open-source"
                >원문 · 새 창 <AppIcon name="ArrowUpRight"
              /></span>
            </a>
          </h3>
          <template v-if="item.kind === 'news' && item.summary?.trim()">
            <span class="document-summary-label section-caption"
              >검색 설명</span
            >
            <p
              class="document-summary"
              tabindex="0"
              :data-narration="'검색 설명. ' + item.summary"
            >
              {{ item.summary }}
            </p>
          </template>
          <span class="sr-only"
            >마지막 수집 {{ timestamp(item.collectedAt) }}</span
          >
        </article>
      </li>
    </ul>
    <div v-if="footerShown" class="document-actions">
      <button
        type="button"
        class="button button-secondary"
        :aria-disabled="busy || !online"
        @click="activateAction"
      >
        {{ actionLabel }}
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
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 12px;
  color: var(--ink);
  background: var(--soft);
  border-radius: 12px;
  font-weight: 550;
  overflow-wrap: anywhere;
  margin: 12px 0 20px;
  line-height: 1.7;
}
.document-status svg {
  flex: none;
  margin-top: 3px;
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
.open-source {
  display: flex;
  align-items: center;
  width: fit-content;
  margin-top: 8px;
  font-size: 1rem;
  font-weight: 600;
  color: var(--focus);
  text-decoration: underline;
  text-underline-offset: 4px;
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
  font-size: 1.125rem;
  line-height: 1.8;
  margin: 0;
}
.document-actions {
  display: grid;
  gap: 12px;
  margin-top: 20px;
}

.document-feed button[aria-disabled='true'] {
  opacity: 0.65;
  cursor: default;
}
</style>
