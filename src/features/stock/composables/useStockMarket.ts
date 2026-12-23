import { validListing, onDemand } from '../utils/stockCatalog'
import { usePeriodChart } from './usePeriodChart'
import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import {
  getQuote,
  getQuoteSnapshot,
  getBars,
  isRestQuote,
  MarketApiError,
  type QuoteView,
  type MarketBars,
} from '@/features/stock/api/market.api'
import {
  speechMode,
  rangePlaybackActive,
} from '@/features/accessibility/stores/audio'
import {
  watchQuoteStream,
  type StreamState,
} from '@/features/stock/api/quoteStream'
import { absent, tradingDay, withReference } from '../utils/quoteChange'
import { fillMinuteGaps, type GapCache } from '../utils/fillMinuteGaps'
import { ageQuote, newerQuote } from '@/features/stock/utils/quoteState'

export function useStockMarket(
  symbol: Ref<string>,
  { quoteOnly = false } = {},
) {
  const displayed = shallowRef<QuoteView | null>(null)
  const gapCache: GapCache = new Map()
  const chart = shallowRef<MarketBars | null>(null)
  const holdChart = computed(
    () => speechMode.value !== 'idle' || rangePlaybackActive.value,
  )
  const now = ref(Date.now())
  const quote = computed(() => ageQuote(displayed.value, now.value))
  const period = ref('1일'),
    loading = ref(true),
    refreshing = ref(false),
    error = ref('')
  const historyState = usePeriodChart(quote, period)
  const chartLoading = ref(false),
    chartError = ref('')
  const connection = ref<StreamState | 'idle'>('idle')
  let latest: QuoteView | null = null,
    pendingChart: MarketBars | undefined
  let generation = 0,
    quoteRequest = 0,
    barRequest = 0,
    disposed = false
  let quoteAbort: AbortController | undefined,
    barAbort: AbortController | undefined
  let quoteDeadline: ReturnType<typeof setTimeout> | undefined,
    barDeadline: ReturnType<typeof setTimeout> | undefined
  let stopStream: (() => void) | undefined
  let recovery: AbortController | undefined
  let seenStream = false
  let lastStreamQuote: QuoteView | null = null

  function publish(next: QuoteView) {
    now.value = Date.now()
    latest = next
    if (
      rangePlaybackActive.value ||
      speechMode.value === 'idle' ||
      !displayed.value
    )
      displayed.value = latest
    error.value = ''
    loading.value = false
  }
  async function recoverReference() {
    recovery?.abort()
    const controller = new AbortController()
    recovery = controller
    try {
      const snapshot = await getQuoteSnapshot(symbol.value, controller.signal)
      if (controller.signal.aborted || !latest) return
      // DB 응답을 기다리는 동안 수신한 체결은 유지하고 같은 거래일의 기준가만 적용한다.
      const selected = newerQuote(latest, snapshot)
      if (selected === snapshot) publish(snapshot)
      else if (
        tradingDay(latest) &&
        tradingDay(latest) === tradingDay(snapshot)
      )
        publish(withReference(latest, snapshot))
    } catch {
      if (
        !controller.signal.aborted &&
        latest &&
        tradingDay(latest) &&
        latest.previousCloseStatus !== 'AVAILABLE'
      )
        publish({ ...latest, ...absent('UNAVAILABLE') })
    } finally {
      if (recovery === controller) recovery = undefined
    }
  }
  let requestedBucket: number | undefined

  function applyTrade(next: QuoteView) {
    if (
      quoteOnly ||
      period.value === '3개월' ||
      holdChart.value ||
      document.visibilityState !== 'visible' ||
      next.source !== 'kiwoom-ticks' ||
      next.sample ||
      !next.asOf ||
      ageQuote(next, Date.now())?.status !== 'fresh'
    )
      return
    const step = period.value === '1주' ? 300000 : 60000
    const bucket = Math.floor(Date.parse(next.asOf) / step) * step
    const current = chart.value
    if (
      (current?.source === 'kiwoom-ticks' ||
        current?.source === 'kiwoom-mixed') &&
      current.intervalMinutes * 60000 === step
    ) {
      const bar = current.bars.at(-1)
      if (bar && Date.parse(bar.start) > bucket) return
      if (bar && Date.parse(bar.start) === bucket) {
        // SSE has no volume. Keep server volume and opening price until reconciliation.
        if (bar.close === next.price) return
        const bars = current.bars.slice()
        bars[bars.length - 1] = {
          ...bar,
          close: next.price,
          high: Number(next.price) > Number(bar.high) ? next.price : bar.high,
          low: Number(next.price) < Number(bar.low) ? next.price : bar.low,
        }
        chart.value = { ...current, bars }
        return
      }
    }
    // Only the server can establish the first trade and volume of a new candle.
    if (
      current?.bars.length &&
      requestedBucket !== bucket &&
      !chartLoading.value
    ) {
      requestedBucket = bucket
      void refreshBars()
    }
  }
  function reconnect() {
    stopStream?.()
    stopStream = undefined
    if (
      disposed ||
      onDemand(symbol.value) ||
      !latest?.source.startsWith('kiwoom-')
    ) {
      connection.value = 'idle'
      return
    }
    const epoch = generation
    stopStream = watchQuoteStream(
      symbol.value,
      latest.dataset,
      (next) => {
        if (epoch !== generation || disposed) return
        if (!latest) return
        const resumed = seenStream && connection.value !== 'connected'
        const advanced = newerQuote(latest, next) === next
        const changedDay = advanced && tradingDay(next) !== tradingDay(latest)
        if (advanced) {
          if (changedDay) recovery?.abort()
          publish(withReference(next, latest))
          applyTrade(next)
        }
        if (advanced || next.orderKey === latest.orderKey)
          lastStreamQuote = next
        seenStream = true
        if (resumed || (changedDay && tradingDay(next))) void recoverReference()
      },
      (state) => {
        if (epoch === generation && !disposed) connection.value = state
      },
    )
  }
  async function refreshBars(force = false) {
    if (
      !latest ||
      disposed ||
      (!force && (chartLoading.value || holdChart.value))
    )
      return
    const epoch = generation,
      request = ++barRequest,
      code = symbol.value,
      range = period.value,
      snapshot = latest
    barAbort?.abort()
    clearTimeout(barDeadline)
    pendingChart = undefined
    chartError.value = ''
    if (range === '3개월') {
      chart.value = null
      chartLoading.value = false
      return
    }
    const anchor = isRestQuote(snapshot)
      ? 'chartAsOf' in snapshot
        ? snapshot.chartAsOf
        : null
      : snapshot.asOf
    if (!anchor) {
      chart.value = null
      chartLoading.value = false
      return
    }
    const abort = new AbortController()
    barAbort = abort
    const active = () =>
      !disposed && epoch === generation && request === barRequest
    barDeadline = setTimeout(() => abort.abort(), 10000)
    chartLoading.value = true
    chartError.value = ''
    try {
      const interval = range === '1주' ? 5 : 1,
        step = interval * 60000
      const end = new Date(Math.floor(Date.parse(anchor) / step) * step + step)
      const start = new Date(
        end.valueOf() - (range === '1주' ? 7 : 1) * 86400000,
      )
      let result = await getBars(
        code,
        start.toISOString(),
        end.toISOString(),
        interval,
        abort.signal,
      )
      if (!active()) return
      if (
        result.dataset !== snapshot.dataset ||
        result.sample !== snapshot.sample
      )
        throw new MarketApiError('INVALID_MARKET_RESPONSE')
      result = await fillMinuteGaps(result, abort.signal, gapCache)
      if (!active()) return
      if (!holdChart.value || !chart.value) {
        chart.value = result
        if (latest && latest.orderKey !== snapshot.orderKey) applyTrade(latest)
      } else pendingChart = result
    } catch {
      if (active())
        chartError.value = '차트를 불러오지 못했어요. 다시 확인해주세요.'
    } finally {
      if (active()) {
        chartLoading.value = false
        clearTimeout(barDeadline)
      }
    }
  }
  async function refresh(force = false, includeBars = !quoteOnly) {
    if (
      disposed ||
      (!force &&
        (refreshing.value || (displayed.value && speechMode.value !== 'idle')))
    )
      return
    const epoch = generation,
      request = ++quoteRequest,
      code = symbol.value,
      acceptedBefore = latest
    quoteAbort?.abort()
    clearTimeout(quoteDeadline)
    const abort = new AbortController()
    quoteAbort = abort
    const active = () =>
      !disposed && epoch === generation && request === quoteRequest
    loading.value = !displayed.value
    refreshing.value = true
    quoteDeadline = setTimeout(() => abort.abort(), 10000)
    try {
      const result = await getQuote(code, abort.signal)
      if (!active()) return
      const selected = newerQuote(latest, result)
      if (
        selected === result ||
        (latest === acceptedBefore &&
          result.orderKey &&
          result.orderKey === selected.orderKey)
      ) {
        recovery?.abort()
        publish(result)
      }
      // REST aggregates lack the order key required by the stream gateway.
      if (!quoteOnly || result.orderKey) {
        if (!stopStream || (force && connection.value === 'failed')) reconnect()
      }
      if (includeBars) await refreshBars(force)
    } catch (cause) {
      // A response failure must not hide a quote accepted meanwhile from SSE.
      if (active() && latest === acceptedBefore)
        error.value =
          cause instanceof MarketApiError && cause.code === 'QUOTE_NOT_FOUND'
            ? '아직 수신한 시세가 없어요.'
            : '시세를 불러오지 못했어요. 다시 확인해주세요.'
    } finally {
      if (active()) {
        loading.value = false
        refreshing.value = false
        clearTimeout(quoteDeadline)
      }
    }
  }
  function reset() {
    generation++
    recovery?.abort()
    seenStream = false
    lastStreamQuote = null
    requestedBucket = undefined
    stopStream?.()
    stopStream = undefined
    quoteAbort?.abort()
    barAbort?.abort()
    clearTimeout(quoteDeadline)
    clearTimeout(barDeadline)
    displayed.value = null
    latest = null
    chart.value = null
    pendingChart = undefined
    error.value = ''
    chartError.value = ''
    refreshing.value = false
    chartLoading.value = false
    connection.value = 'idle'
    if (validListing(symbol.value)) void refresh(true)
    else {
      loading.value = false
      error.value = '종목 코드를 확인해주세요.'
    }
  }
  watch(symbol, reset, { immediate: true, flush: 'sync' })
  watch(period, () => {
    requestedBucket = undefined
    chart.value = null
    pendingChart = undefined
    void refreshBars(true)
  })
  watch([speechMode, rangePlaybackActive], () => {
    if (speechMode.value === 'idle' || rangePlaybackActive.value)
      displayed.value = latest
    if (!holdChart.value && pendingChart) {
      chart.value = pendingChart
      pendingChart = undefined
    }
    if (!holdChart.value && latest) applyTrade(latest)
  })
  const clock = setInterval(() => {
    now.value = Date.now()
  }, 1000)
  const poll = () => {
    if (document.visibilityState !== 'visible') return
    now.value = Date.now()
    const needsQuote =
      connection.value !== 'connected' || quote.value?.status !== 'fresh'
    if (quoteOnly) {
      if (needsQuote) void refresh()
    } else if (latest?.source.startsWith('kiwoom-')) {
      // Keep chart polling independent of slow or failed fallback quotes.
      // A fresh REST response does not prove the stream has resumed.
      if (
        needsQuote ||
        ageQuote(lastStreamQuote, now.value)?.status !== 'fresh'
      )
        void refresh(false, false)
      if (period.value !== '3개월') void refreshBars()
    } else void refresh()
  }
  const polling = setInterval(poll, 5000)
  document.addEventListener('visibilitychange', poll)
  onScopeDispose(() => {
    disposed = true
    generation++
    recovery?.abort()
    seenStream = false
    lastStreamQuote = null
    stopStream?.()
    quoteAbort?.abort()
    barAbort?.abort()
    clearTimeout(quoteDeadline)
    clearTimeout(barDeadline)
    clearInterval(clock)
    clearInterval(polling)
    document.removeEventListener('visibilitychange', poll)
  })
  return {
    quote,
    chart,
    period,
    loading,
    refreshing,
    error,
    history: historyState.history,
    interval: historyState.interval,
    retryHistory: historyState.retryHistory,
    chartLoading: computed(() =>
      period.value === '3개월'
        ? historyState.pending.value
        : chartLoading.value,
    ),
    chartError: computed(() =>
      period.value === '3개월' ? historyState.failure.value : chartError.value,
    ),
    connection,
    refresh,
    reconnect,
  }
}
