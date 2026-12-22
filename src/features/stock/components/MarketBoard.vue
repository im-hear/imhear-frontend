<script setup lang="ts">
import { computed, ref } from 'vue'
import { Heart } from '@lucide/vue'
import { stocks } from '../utils/stockCatalog'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { formatWon } from '@/utils/format'
import { percent, stamp, spokenRate, type RankingRow } from '../api/board'
import { speechDateTime } from '@/utils/spoken'
import StockLogo from './StockLogo.vue'

const props = defineProps<{
  rows?: RankingRow[]
  favorites?: boolean
  failed: boolean
}>()
const store = useWatchlistStore()
const options = ['거래대금', '거래량', '급상승', '급하락', '시가총액'] as const
const sort = ref<(typeof options)[number]>('거래대금')
function metric(row: RankingRow) {
  switch (sort.value) {
    case '거래량':
      return row.volume
    case '급상승':
      return row.rate
    case '급하락':
      return -row.rate
    case '시가총액':
      return row.marketCap
    default:
      return row.turnover
  }
}
const items = computed(() => {
  const list = stocks.map((stock) => ({
    stock,
    row: props.rows?.find((r) => r.symbol === stock.symbol),
  }))
  if (props.favorites)
    return list.filter(({ stock }) => store.watched.includes(stock.symbol))
  return list.sort((a, b) => {
    if (!a.row || !b.row) return 0
    const left = metric(a.row),
      right = metric(b.row)
    return left === right ? 0 : left > right ? -1 : 1
  })
})
function compact(value: bigint) {
  for (const [scale, label] of [
    [1000000000000n, '조'],
    [100000000n, '억'],
    [10000n, '만'],
  ] as const) {
    if (value >= scale)
      return (
        (Number((value * 10n + scale / 2n) / scale) / 10).toLocaleString(
          'ko-KR',
        ) +
        label +
        '원'
      )
  }
  return formatWon(String(value))
}
const quoteLabels = {
  fresh: '최신 시세',
  stale: '시세 지연',
  future: '미래 시각',
  unknown: '상태 미확인',
}
function quoteLabel(row: RankingRow) {
  return props.failed ? '마지막 조회 값' : quoteLabels[row.status]
}
function rowNarration(
  name: string,
  row: RankingRow | undefined,
  index: number,
) {
  if (!row) return name + (props.failed ? ' 시세 조회 실패' : ' 시세 조회 중')
  const { day, time } = speechDateTime(row.asOf)
  const metricText =
    sort.value === '거래량'
      ? '거래량 ' + row.volume + '주'
      : '거래대금 ' + compact(row.turnover)
  return [
    props.favorites ? name : `${sort.value} ${index + 1}위 ${name}`,
    props.failed ? '갱신 실패, 마지막 조회 값' : quoteLabel(row),
    formatWon(row.price),
    spokenRate(row.rate),
    `${day} ${time} 기준`,
    props.favorites ? '' : metricText + ', 시가총액 ' + compact(row.marketCap),
    '종목 상세 보기',
  ]
    .filter(Boolean)
    .join('. ')
}
const times = computed(() => [
  ...new Set(
    items.value.flatMap(({ row }) =>
      row ? [stamp(Date.parse(row.asOf))] : [],
    ),
  ),
])
</script>
<template>
  <section
    class="panel board"
    :class="{ favorites }"
    :aria-label="favorites ? '관심종목' : '실시간 차트'"
  >
    <div class="section-heading">
      <h2>{{ favorites ? '관심종목' : '실시간 차트' }}</h2>
      <RouterLink :to="favorites ? '/watchlist' : '/search'"
        >{{ favorites ? '전체 보기' : '종목 검색' }} ›</RouterLink
      >
    </div>
    <p v-if="!items.length">
      아래 실시간 차트에서 하트를 눌러 관심종목을 추가해 보세요.
    </p>
    <template v-else>
      <div
        v-if="!favorites"
        class="filters"
        role="group"
        aria-label="순위 정렬"
      >
        <button
          v-for="key in options"
          :key="key"
          :aria-pressed="sort === key"
          @click="sort = key"
        >
          {{ key }}
        </button>
      </div>
      <p v-if="failed" class="meta" role="status">
        {{ rows ? '갱신 실패 · 마지막 조회 값' : '시세를 확인하지 못했어요.' }}
      </p>
      <p v-else-if="!rows" role="status" class="meta loading-status">
        시세 조회 중…
      </p>
      <p v-if="rows" class="meta">
        {{ times.length === 1 ? times[0] + ' 기준' : '종목별 기준 시각' }} ·
        네이버 증권
      </p>
      <div v-if="!favorites" class="cols labels" aria-hidden="true">
        <span>순위 · 종목</span><span>현재가</span><span>등락률</span
        ><span>{{ sort === '거래량' ? '거래량' : '거래대금' }}</span
        ><span>시가총액</span>
      </div>
      <ol>
        <li v-for="({ stock, row }, index) in items" :key="stock.symbol">
          <button
            class="heart"
            :aria-label="
              stock.name +
              ' 관심 종목 ' +
              (store.watched.includes(stock.symbol) ? '해제' : '추가')
            "
            :aria-pressed="store.watched.includes(stock.symbol)"
            @click="store.toggleWatch(stock.symbol)"
          >
            <Heart
              :size="18"
              :fill="
                store.watched.includes(stock.symbol) ? 'currentColor' : 'none'
              "
              aria-hidden="true"
            />
          </button>
          <RouterLink
            :to="'/stocks/' + stock.symbol"
            class="cols"
            :data-narration="rowNarration(stock.name, row, index)"
          >
            <span class="company">
              <span v-if="!favorites && row" class="rank"
                >{{ index + 1 }}<span class="sr-only">위</span></span
              >
              <StockLogo :stock="stock" :size="30" />
              <span>
                {{ stock.name }}
                <small
                  v-if="row"
                  class="quote-state"
                  :class="{
                    warning:
                      !failed &&
                      (row.status === 'stale' || row.status === 'future'),
                  }"
                  >{{ quoteLabel(row) }}</small
                >
                <small v-if="row && times.length > 1"
                  >{{ stamp(Date.parse(row.asOf)) }} 기준</small
                >
                <span v-else-if="row" class="sr-only"
                  >{{ stamp(Date.parse(row.asOf)) }} 기준</span
                >
              </span>
            </span>
            <strong
              ><span class="sr-only">현재가 </span
              >{{ row ? formatWon(row.price) : '—' }}</strong
            >
            <span
              :class="{
                'price-up': row && row.rate > 0,
                'price-down': row && row.rate < 0,
              }"
              ><span class="sr-only">등락률 </span
              >{{ row ? percent(row.rate) + '%' : '—' }}</span
            >
            <template v-if="!favorites">
              <span class="more"
                ><span>{{ sort === '거래량' ? '거래량' : '거래대금' }} </span
                >{{
                  !row
                    ? '—'
                    : sort === '거래량'
                      ? row.volume.toLocaleString('ko-KR') + '주'
                      : compact(row.turnover)
                }}</span
              >
              <span class="more"
                ><span>시가총액 </span
                >{{ row ? compact(row.marketCap) : '—' }}</span
              >
            </template>
          </RouterLink>
        </li>
      </ol>
    </template>
  </section>
</template>
<style scoped>
.board {
  container-type: inline-size;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.section-heading a {
  color: var(--focus);
  font-size: 1rem;
  font-weight: 600;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  background: var(--soft);
  border-radius: 10px;
  padding: 4px;
  gap: 3px;
  width: fit-content;
}
button {
  display: grid;
  place-items: center;
  color: var(--muted);
  border: 0;
  background: none;
  min-height: 40px;
  font-size: 0.95rem;
  padding: 0 12px;
  border-radius: 8px;
}
.filters [aria-pressed='true'] {
  background: var(--surface);
  box-shadow: 0 1px 4px #14253d21;
  color: var(--ink);
  font-weight: 700;
}
.meta {
  word-break: keep-all;
}
.meta,
.labels,
small {
  color: var(--muted);
  font-size: 0.875rem;
}
.meta {
  margin: 10px 0;
}
small {
  display: block;
}
.quote-state {
  margin-top: 2px;
  font-weight: 500;
  word-break: keep-all;
}
.quote-state.warning {
  color: var(--ink);
  background: var(--soft);
  width: fit-content;
  border: 1px solid var(--line);
  padding: 0 5px;
  border-radius: 5px;
  font-weight: 700;
}
ol {
  padding: 0;
  list-style: none;
  margin: 0;
}
li {
  display: flex;
  align-items: center;
  border-top: 1px solid var(--line);
  font-size: 1rem;
}
li:hover,
button:hover {
  background: var(--soft);
}
.heart {
  flex: none;
  width: 40px;
  padding: 0;
}
.heart[aria-pressed='true'] {
  color: var(--up);
}
.cols {
  display: grid;
  flex: 1;
  min-width: 0;
  grid-template-columns: 2fr 1.15fr 0.9fr 1.25fr 1.2fr;
  align-items: center;
  gap: 8px;
  text-align: right;
  padding: 14px 0;
}
.cols > :first-child {
  text-align: left;
}
.labels {
  padding: 9px 0 9px 40px;
  border-top: 1px solid var(--line);
}
.company {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  font-weight: 600;
}
.rank {
  min-width: 1em;
  color: var(--focus);
}
.more span {
  position: absolute;
  clip-path: inset(50%);
  width: 1px;
  height: 1px;
  overflow: hidden;
}
.favorites .cols {
  grid-template-columns: 1fr auto;
  gap: 0 6px;
}
.favorites .company {
  grid-row: span 2;
}
@container (max-width:43rem) {
  .filters button {
    flex: 1 0 auto;
    padding: 0 5px;
    font-size: 0.875rem;
  }
  .filters {
    width: 100%;
  }
  .labels {
    display: none;
  }
  .cols {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 3px 6px;
  }
  .company {
    grid-row: span 2;
    gap: 6px;
  }
  .more {
    margin-top: 4px;
    color: var(--muted);
    font-size: 0.875rem;
    text-align: right;
  }
  .more:nth-last-child(2) {
    text-align: left;
  }
  .more span {
    margin-right: 4px;
    position: static;
    clip-path: none;
  }
  .heart {
    width: 34px;
    align-self: flex-start;
    margin-top: 15px;
  }
}
@container (max-width:19rem) {
  .cols,
  .favorites .cols {
    grid-template-columns: minmax(0, 1fr);
  }
  .more:nth-last-child(2) {
    text-align: right;
  }
  .company,
  .favorites .company {
    grid-row: auto;
  }
  .heart {
    align-self: flex-start;
    margin-top: 9px;
  }
}
</style>
