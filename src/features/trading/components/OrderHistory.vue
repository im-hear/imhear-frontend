<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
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
    if (!signal.aborted) loading.value = false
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
watch(filter, () => {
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
  <section
    class="panel history"
    aria-label="오늘의 주문 내역"
    :aria-busy="loading"
  >
    <div class="heading">
      <div>
        <h2>오늘의 주문 내역</h2>
        <p v-if="history" class="muted">
          <time :datetime="history.date">{{ history.date }}</time> KST · KRX
        </p>
      </div>
      <button
        v-if="!accessLost"
        class="button button-secondary button-small"
        :disabled="loading"
        @click="refresh"
      >
        <AppIcon name="RefreshCw" :size="18" />새로고침
      </button>
    </div>
    <p v-if="loading" role="status">주문 내역을 확인하고 있어요.</p>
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
      <p v-if="!history.orders.length" role="status">
        오늘 주문 내역이 없어요.
      </p>
      <template v-else>
        <div class="filters" role="group" aria-label="체결 상태">
          <button
            v-for="item in filters"
            :key="item"
            class="button button-small"
            :class="filter === item ? 'button-primary' : 'button-secondary'"
            :aria-pressed="filter === item"
            @click="filter = item"
          >
            {{ item }}
          </button>
        </div>
        <p class="muted">부분 체결은 미체결과 체결 양쪽에 표시돼요.</p>
        <div class="heading">
          <strong role="status"
            >{{ filter }} {{ number(rows.length) }}개 항목</strong
          >
          <button
            class="button button-secondary button-small"
            :disabled="!rows.length"
            @click="readSummary"
          >
            <AppIcon name="Volume2" :size="18" />요약 듣기
          </button>
        </div>
        <p v-if="!rows.length">해당하는 내역이 없어요.</p>
        <ul v-else>
          <li v-for="(row, index) in rows" :key="index">
            <div class="heading">
              <h3>
                {{ findStock(row.symbol)?.name ?? row.symbol }}
                <span :class="row.side">{{
                  row.side === 'BUY' ? '매수' : '매도'
                }}</span>
              </h3>
              <strong class="badge">{{ labels[row.status] }}</strong>
            </div>
            <p>
              주문 {{ number(row.quantity) }}주 · 체결
              {{ number(row.filledQuantity) }}주 · 잔량
              {{ number(row.remainingQuantity) }}주
            </p>
            <p v-if="row.status === 'UNCONFIRMED'" class="muted">
              체결 여부가 불분명해요. 키움 모의투자에서 확인해 주세요.
            </p>
            <button
              class="button button-secondary button-small"
              :aria-expanded="expanded === index"
              @click="expanded = expanded === index ? undefined : index"
            >
              {{ expanded === index ? '상세 닫기' : '상세 보기' }}
              <AppIcon name="ChevronDown" :size="18" />
            </button>
            <dl v-if="expanded === index" class="detail-list">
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
                  {{ row.price === 0 ? '시장가' : number(row.price) + '원' }}
                </dd>
              </div>
            </dl>
          </li>
        </ul>
      </template>
    </template>
  </section>
</template>

<style scoped>
.history,
li {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.history :is(h2, h3, p, ul, dl) {
  margin: 0;
}
.heading,
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.filters button {
  flex: 1 1 auto;
}
.muted {
  color: var(--muted);
}
ul {
  list-style: none;
  padding: 0;
}
li {
  border-top: 1px solid var(--line);
  padding: 18px 0;
  gap: 10px;
}
li:last-child {
  padding-bottom: 0;
}
li button {
  justify-self: end;
}
button[aria-expanded='true'] :deep(svg) {
  transform: rotate(180deg);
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
</style>
