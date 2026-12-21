import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import {
  getPeriodChart,
  MarketApiError,
  type QuoteView,
} from '../api/market.api'
import {
  threeMonths,
  type Interval,
  type PeriodChart,
} from '../utils/periodChart'

function errorText(cause: unknown) {
  if (cause instanceof MarketApiError) {
    switch (cause.code) {
      case 'CHART_SOURCE_DISABLED':
        return '이 시세에서는 장기 차트를 제공하지 않아요.'
      case 'CHART_RANGE_INVALID':
        return '차트 조회 기간을 확인해주세요.'
      case 'INVALID_MARKET_RESPONSE':
        return '차트 데이터가 올바르지 않아 표시할 수 없어요.'
    }
  }
  return '장기 차트를 불러오지 못했어요. 잠시 후 다시 확인해주세요.'
}

export function usePeriodChart(
  quote: Ref<QuoteView | null>,
  period: Ref<string>,
) {
  const interval = ref<Interval>('DAY')
  const history = shallowRef<PeriodChart | null>(null)
  const pending = ref(false)
  const failure = ref('')
  const retry = ref(0)
  // 가격이 바뀌어도 동일 종목·데이터셋의 이력은 다시 요청하지 않는다.
  const active = computed(() => (period.value === '3개월' ? quote.value : null))
  watch(
    [() => active.value?.symbol, () => active.value?.dataset, interval, retry],
    async ([symbol, dataset, unit], _, cleanup) => {
      history.value = null
      failure.value = ''
      pending.value = false
      if (!symbol || !dataset) return
      const controller = new AbortController()
      cleanup(() => controller.abort())
      pending.value = true
      try {
        const result = await getPeriodChart(
          symbol,
          dataset,
          unit,
          threeMonths(),
          controller.signal,
        )
        if (!controller.signal.aborted) history.value = result
      } catch (cause) {
        if (!controller.signal.aborted) failure.value = errorText(cause)
      } finally {
        if (!controller.signal.aborted) pending.value = false
      }
    },
    { flush: 'sync' },
  )
  function retryHistory() {
    if (!pending.value) retry.value++
  }
  return { history, interval, pending, failure, retryHistory }
}
