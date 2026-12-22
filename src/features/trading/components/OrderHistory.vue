<script setup lang="ts">
import RefreshIcon from '@/components/ui/RefreshIcon.vue'
import AccountLoading from '@/features/portfolio/components/AccountLoading.vue'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import OrderInvestments from './OrderInvestments.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { speak, stopAudio } from '@/features/accessibility/stores/audio'
import { useAuthSession } from '@/features/auth/stores/session'
import { findStock } from '@/features/stock/utils/stockCatalog'
import { AppError } from '@/lib/http'
import { getOrderHistory } from '../api/history'

type History = Awaited<ReturnType<typeof getOrderHistory>>
const props = defineProps<{ accountId: string }>()
const emit = defineEmits<{ accessLost: [] }>()
const auth = useAuthSession()
const history = shallowRef<History>()
const loading = ref(false)
const failed = ref(false)
const accessLost = ref(false)
const filters = ['전체', '미체결', '체결'] as const
const filter = ref<(typeof filters)[number]>('전체')
const open = ref(true)
const refreshKey = ref(0)
const expanded = ref<number>()
const labels = {
  OPEN: '미체결',
  PARTIAL: '부분 체결',
  FILLED: '체결 완료',
  UNCONFIRMED: '미확정',
}
const rows = computed(() => {
  const orders = history.value?.orders ?? []
  if (filter.value === '미체결')
    return orders.filter((row) => row.remainingQuantity > 0)
  if (filter.value === '체결')
    return orders.filter((row) => row.filledQuantity > 0)
  return orders
})
const number = new Intl.NumberFormat('ko-KR').format
let reading: ReturnType<typeof speak> | undefined
let request: AbortController | undefined

function stopSummary() {
  if (reading?.()) stopAudio()
  reading = undefined
}
function clear() {
  request?.abort()
  history.value = undefined
  loading.value = false
  failed.value = false
  accessLost.value = false
  expanded.value = undefined
  stopSummary()
}
async function refresh() {
  open.value = true
  clear()
  const id = props.accountId
  if (!id || !auth.state.member) return
  request = new AbortController()
  const { signal } = request
  loading.value = true
  try {
    const result = await getOrderHistory(auth, id, signal)
    if (signal.aborted) return
    if (result.accountId !== id) throw new AppError('PAPER_ACCOUNT_MISMATCH')
    history.value = result
  } catch (error) {
    if (signal.aborted) return
    if (
      error instanceof AppError &&
      (error.status === 401 ||
        error.status === 403 ||
        error.status === 404 ||
        error.code === 'SESSION_CHANGED' ||
        error.code === 'PAPER_ACCOUNT_MISMATCH')
    ) {
      accessLost.value = true
      return
    }
    failed.value = true
  } finally {
    if (!signal.aborted) {
      loading.value = false
      if (!accessLost.value) refreshKey.value++
    }
  }
}
watch(
  () => props.accountId,
  () => {
    filter.value = '전체'
    void refresh()
  },
  { immediate: true, flush: 'sync' },
)
watch(() => auth.state.member?.id, clear, { flush: 'sync' })
onScopeDispose(clear)
watch([filter, open], () => {
  expanded.value = undefined
  stopSummary()
})

function readSummary() {
  const items = rows.value
  const summary = items
    .slice(0, 3)
    .map((row) =>
      [
        findStock(row.symbol)?.name ?? row.symbol.split('').join(' '),
        row.side === 'BUY' ? '매수' : '매도',
        labels[row.status],
        `주문 ${number(row.quantity)}주, 체결 ${number(row.filledQuantity)}주, 잔량 ${number(row.remainingQuantity)}주.`,
      ].join(' '),
    )
  reading = speak(
    [
      `오늘의 모의주문 내역, ${filter.value} ${number(items.length)}개 항목.`,
      items.length > 3 ? '앞의 세 항목을 읽을게요.' : '',
      ...summary,
    ].join(' '),
    { title: '주문 요약 듣기', message: '선택한 내역을 읽고 있어요.' },
  )
}
</script>

<template>
  <div class="account-history">
    <OrderInvestments
      v-if="refreshKey && !accessLost"
      :account-id="accountId"
      :refresh-key="refreshKey"
    />
    <section class="history" aria-label="오늘의 주문 내역" :aria-busy="loading">
      <div class="heading">
        <h2>
          <button class="toggle" :aria-expanded="open" @click="open = !open">
            주문내역 <AppIcon name="ChevronDown" :size="18" />
          </button>
        </h2>
        <button
          v-if="history?.orders.length"
          class="icon"
          aria-label="요약 듣기"
          title="요약 듣기"
          :disabled="!rows.length"
          @click="readSummary"
        >
          <AppIcon name="Volume2" :size="18" />
        </button>
        <button
          v-if="!accessLost"
          class="refresh-action"
          aria-label="새로고침"
          title="새로고침"
          :disabled="loading"
          @click="refresh"
        >
          <RefreshIcon :spinning="loading" />
        </button>
      </div>
      <div v-show="open">
        <AccountLoading v-if="loading && !history"
          >주문 내역을 확인하고 있어요.</AccountLoading
        >
        <template v-else-if="accessLost">
          <p role="alert">연결된 모의계좌를 다시 확인해 주세요.</p>
          <button class="button button-secondary" @click="emit('accessLost')">
            계좌 다시 확인
          </button>
        </template>
        <p v-else-if="failed" role="alert">
          주문 내역을 불러오지 못했어요. 새로고침해 주세요.
        </p>
        <template v-else-if="history">
          <div class="toolbar">
            <div class="filters" role="group" aria-label="체결 상태">
              <button
                v-for="item in filters"
                :key="item"
                :aria-pressed="filter === item"
                @click="filter = item"
              >
                {{ item }}
              </button>
            </div>
            <time :datetime="history.date"
              >{{ history.date.slice(0, 4) }}년
              {{ Number(history.date.slice(5, 7)) }}월
              {{ Number(history.date.slice(8)) }}일</time
            >
          </div>
          <p v-if="!history.orders.length" role="status" class="empty">
            오늘 주문 내역이 없어요.
          </p>
          <template v-else>
            <div class="caption">
              <strong>{{ history.date.slice(0, 4) }}</strong>
              <span role="status"
                >{{ filter }} {{ number(rows.length) }}개 항목</span
              >
            </div>
            <p v-if="!rows.length" class="empty">해당하는 내역이 없어요.</p>
            <ul v-else>
              <li v-for="(row, index) in rows" :key="index">
                <button
                  class="row"
                  :aria-expanded="expanded === index"
                  @click="expanded = expanded === index ? undefined : index"
                >
                  <span class="sr-only">{{
                    expanded === index ? '상세 닫기' : '상세 보기'
                  }}</span>
                  <time :datetime="history.date"
                    >{{ Number(history.date.slice(5, 7)) }}.{{
                      history.date.slice(8)
                    }}</time
                  >
                  <span>{{ findStock(row.symbol)?.name ?? row.symbol }}</span>
                  <span class="amount">
                    {{
                      row.price === 0
                        ? '시장가'
                        : '주당 ' + number(row.price) + '원'
                    }}
                    <span :class="row.side"
                      >{{
                        row.status === 'PARTIAL'
                          ? number(row.filledQuantity) + '/'
                          : ''
                      }}{{ number(row.quantity) }}주
                      {{ row.side === 'BUY' ? '매수' : '매도' }}
                      {{ labels[row.status] }}</span
                    >
                  </span>
                </button>
                <p v-if="row.status === 'UNCONFIRMED'" class="note">
                  체결 여부가 불분명해요. 키움 모의투자에서 확인해 주세요.
                </p>
                <dl v-if="expanded === index" class="detail-list">
                  <div>
                    <dt>주문 수량</dt>
                    <dd>{{ number(row.quantity) }}주</dd>
                  </div>
                  <div>
                    <dt>체결 수량</dt>
                    <dd>{{ number(row.filledQuantity) }}주</dd>
                  </div>
                  <div>
                    <dt>잔량</dt>
                    <dd>{{ number(row.remainingQuantity) }}주</dd>
                  </div>
                  <div>
                    <dt>주문번호</dt>
                    <dd>{{ row.orderNumber }}</dd>
                  </div>
                  <div>
                    <dt>종목 코드</dt>
                    <dd>{{ row.symbol }}</dd>
                  </div>
                  <div>
                    <dt>주문 단가</dt>
                    <dd>
                      {{
                        row.price === 0 ? '시장가' : number(row.price) + '원'
                      }}
                    </dd>
                  </div>
                </dl>
              </li>
            </ul>
          </template>
        </template>
      </div>
    </section>
  </div>
</template>
<style scoped>
.account-history {
  max-width: 34rem;
  margin: auto;
  font-size: 1rem;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.history {
  border-top: 1px solid var(--line);
  padding-top: 5px;
}
.history :is(h2, p, ul, dl) {
  margin: 0;
}
.heading,
.toolbar,
.filters,
.caption,
.toggle,
.icon {
  display: flex;
  align-items: center;
}
.heading h2 {
  flex: 1;
  font-size: 1rem;
}
.history button {
  padding: 0;
  background: transparent;
  border: 0;
  font: inherit;
  min-height: 44px;
  border-radius: 8px;
}
.history .button {
  padding: 8px 12px;
  color: var(--brand);
}
.toggle {
  width: 100%;
  justify-content: space-between;
  font-weight: 650;
}
.toggle :deep(svg),
.icon,
.filters,
.note,
.caption span,
.empty {
  color: var(--muted);
}
.toggle[aria-expanded='false'] :deep(svg) {
  transform: rotate(-90deg);
}
.icon {
  width: 40px;
  justify-content: center;
}
.toolbar,
.caption {
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px;
}
.toolbar {
  font-size: 0.9rem;
}
.toolbar time {
  margin-left: auto;
}
.filters {
  flex-wrap: wrap;
}
.filters button {
  padding: 0 9px;
  min-height: 36px;
}
.filters [aria-pressed='true'],
.history button:hover {
  background: color-mix(in srgb, var(--ink) 6%, transparent);
  color: var(--ink);
}
.filters [aria-pressed='true'] {
  font-weight: 700;
}
.caption {
  margin: 14px 0 4px;
  font-size: 1.05rem;
}
.caption span,
.amount span,
.note {
  font-size: 0.86rem;
}
ul {
  list-style: none;
  padding: 0;
}
.history .row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) minmax(0, auto);
  align-items: center;
  gap: clamp(6px, 3vw, 18px);
  width: 100%;
  text-align: left;
  font-weight: 550;
  font-size: 0.96rem;
  line-height: 1.5;
  padding: 7px 0;
}
.amount {
  text-align: right;
  max-width: 10rem;
}
.amount span {
  display: block;
}
.BUY {
  color: var(--up);
}
.SELL {
  color: var(--down);
}
.detail-list {
  background: var(--soft);
  border-radius: 12px;
  padding: 12px;
}
.empty {
  padding: 36px 0;
  text-align: center;
}
.note {
  padding-bottom: 10px;
}
@media (max-width: 360px) {
  .history .row {
    gap: 6px;
    font-size: 0.9rem;
  }
  .amount {
    max-width: 7.5rem;
  }
}
</style>
