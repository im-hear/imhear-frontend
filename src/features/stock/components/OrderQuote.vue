<script setup lang="ts">
import { computed, watch } from 'vue'
import { isRestQuote } from '@/features/stock/api/market.api'
import { useStockMarket } from '@/features/stock/composables/useStockMarket'
import { describeChange } from '@/features/stock/utils/quote'
import { formatWon } from '@/utils/format'

const props = defineProps<{ symbol: string }>()
const emit = defineEmits<{ price: [value: string | undefined] }>()
const { quote, error, connection, refreshing, refresh } = useStockMarket(
  computed(() => props.symbol),
  { quoteOnly: true },
)
const label = computed(() => {
  const q = quote.value
  if (!q) return ''
  if (q.sample || q.status === 'sample') return '예시 시세'
  if (q.status === 'future') return '시각 확인 필요'
  if (error.value || isRestQuote(q) || q.status !== 'fresh')
    return '마지막 시세'
  return '현재가'
})
const live = computed(
  () =>
    quote.value?.status === 'fresh' &&
    !quote.value.sample &&
    !error.value &&
    connection.value === 'connected',
)
const change = computed(() => quote.value && describeChange(quote.value))
watch(
  () => (live.value ? quote.value?.price : undefined),
  (value) => emit('price', value),
  { immediate: true },
)
const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
const stamp = computed(() => quote.value?.asOf ?? quote.value?.receivedAt)
</script>

<template>
  <div class="order-quote">
    <template v-if="quote && stamp">
      <div class="price">
        <span>{{ label }}</span>
        <strong>{{ formatWon(quote.price) }}</strong>
        <span v-if="change?.direction" :class="change.direction">
          전일 대비 {{ change.label }} {{ change.amount }} ({{ change.rate }})
        </span>
      </div>
      <div class="source">
        <span v-if="live" class="live">실시간</span>
        <span v-else-if="error">갱신 실패 · </span>
        <span v-else-if="connection === 'reconnecting'">재연결 중 · </span>
        <span v-else-if="connection === 'failed'">실시간 연결 끊김 · </span>
        {{ quote.asOf ? '체결 시각' : '조회 시각' }}
        <time :datetime="stamp">{{ clock.format(new Date(stamp)) }} KST</time>
        <div v-if="isRestQuote(quote)">체결 시각은 제공되지 않아요.</div>
      </div>
    </template>
    <span v-else :class="{ 'loading-status': !error }">{{
      error ? '시세를 확인하지 못했어요.' : '시세를 확인하고 있어요.'
    }}</span>
    <button
      v-if="error || connection === 'failed'"
      class="button button-secondary"
      :disabled="refreshing"
      @click="refresh(true)"
    >
      시세 다시 연결
    </button>
  </div>
</template>

<style scoped>
.order-quote,
.price {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 14px;
  overflow-wrap: anywhere;
}
.order-quote {
  justify-content: space-between;
  margin-bottom: 16px;
  padding: 16px 20px;
  background: var(--blue-soft);
  border-radius: 16px;
}
.price {
  font-weight: 700;
}
.price strong {
  font-size: 1.65rem;
  font-variant-numeric: tabular-nums;
}
.UP {
  color: var(--up);
}
.DOWN {
  color: var(--down);
}
.live {
  color: var(--brand);
  font-weight: 700;
  margin-right: 6px;
}
.live::before {
  content: '';
  display: inline-block;
  width: 0.5em;
  height: 0.5em;
  margin-right: 0.35em;
  border-radius: 50%;
  background: currentColor;
}
.source {
  color: var(--muted);
  font-size: 0.9375rem;
  line-height: 1.6;
}
</style>
