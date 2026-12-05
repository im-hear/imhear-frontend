import { onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import {
  getQuote,
  getBars,
  MarketApiError,
  type MarketQuote,
  type MarketBars,
} from '../api/market'
import { speechMode } from './audio'

export function useStockMarket(symbol: Ref<string>) {
  const quote = shallowRef<MarketQuote | null>(null)
  const chart = shallowRef<MarketBars | null>(null)
  const period = ref('1일')
  const loading = ref(true),
    refreshing = ref(false),
    error = ref('')
  const chartLoading = ref(false),
    chartError = ref('')
  let generation = 0,
    controller: AbortController | undefined
  let displayedSymbol = ''
  let deadline: ReturnType<typeof setTimeout> | undefined

  async function refresh(force = false) {
    if (!force && quote.value && speechMode.value !== 'idle') return
    if (refreshing.value && !force) return
    const current = ++generation
    controller?.abort()
    clearTimeout(deadline)
    controller = new AbortController()
    const signal = controller.signal,
      code = symbol.value,
      range = period.value
    if (code !== displayedSymbol) {
      quote.value = null
      chart.value = null
      displayedSymbol = code
    }
    loading.value = !quote.value
    refreshing.value = true
    error.value = ''
    chartError.value = ''
    deadline = setTimeout(() => controller?.abort(), 10000)
    const active = () => current === generation
    try {
      const result = await getQuote(code, signal)
      if (!active()) return
      if (!force && quote.value && speechMode.value !== 'idle') return
      quote.value = result
      loading.value = false
      if (range === '3개월') {
        chart.value = null
        return
      }
      chartLoading.value = true
      try {
        const anchor =
          result.source === 'kis-rest-price' ? result.chartAsOf : result.asOf
        if (!anchor) {
          chart.value = null
          return
        }
        const interval = range === '1주' ? 60 : 1
        const step = interval * 60000
        const end = new Date(
          Math.floor(Date.parse(anchor) / step) * step + step,
        )
        const start = new Date(
          end.valueOf() - (range === '1주' ? 7 : 1) * 86400000,
        )
        const bars = await getBars(
          code,
          start.toISOString(),
          end.toISOString(),
          interval,
          signal,
        )
        if (!active()) return
        if (!force && speechMode.value !== 'idle') return
        if (bars.dataset !== result.dataset || bars.sample !== result.sample)
          throw new MarketApiError('INVALID_MARKET_RESPONSE')
        chart.value = bars
      } catch {
        if (active()) {
          chart.value = null
          chartError.value = '차트를 불러오지 못했어요. 다시 확인해주세요.'
        }
      }
    } catch (cause) {
      if (active()) {
        error.value =
          cause instanceof MarketApiError && cause.code === 'QUOTE_NOT_FOUND'
            ? '아직 수신한 시세가 없어요.'
            : '시세를 불러오지 못했어요. 다시 확인해주세요.'
      }
    } finally {
      if (active()) {
        loading.value = false
        refreshing.value = false
        chartLoading.value = false
        clearTimeout(deadline)
      }
    }
  }
  watch(
    [symbol, period],
    () => {
      chart.value = null
      void refresh(true)
    },
    { immediate: true },
  )
  const polling = setInterval(() => {
    if (document.visibilityState === 'visible') void refresh()
  }, 5000)
  const visible = () => {
    if (document.visibilityState === 'visible') void refresh()
  }
  document.addEventListener('visibilitychange', visible)
  onScopeDispose(() => {
    generation++
    controller?.abort()
    clearTimeout(deadline)
    clearInterval(polling)
    document.removeEventListener('visibilitychange', visible)
  })
  return {
    quote,
    chart,
    period,
    loading,
    refreshing,
    error,
    chartLoading,
    chartError,
    refresh,
  }
}
