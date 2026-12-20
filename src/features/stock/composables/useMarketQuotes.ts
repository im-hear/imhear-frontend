import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import { getQuote, type MarketQuote } from '@/features/stock/api/market.api'
import { speechMode } from '@/features/accessibility/stores/audio'

type QuoteEntry = { quote: MarketQuote | null; error: string }
export function useMarketQuotes(symbols: Ref<string[]>) {
  const quotes = shallowRef<Record<string, QuoteEntry>>({})
  let generation = 0,
    controller: AbortController | undefined
  let busy = false
  async function refresh(force = false) {
    if (!force && speechMode.value !== 'idle') return
    if (busy && !force) return
    const current = ++generation
    controller?.abort()
    const request = new AbortController()
    controller = request
    const codes = [...new Set(symbols.value)]
    quotes.value = Object.fromEntries(
      codes
        .filter((code) => quotes.value[code])
        .map((code) => [code, quotes.value[code]!]),
    )
    busy = true
    const deadline = setTimeout(() => request.abort(), 10000)
    try {
      await Promise.all(
        codes.map(async (code) => {
          try {
            const quote = await getQuote(code, request.signal)
            if (
              current === generation &&
              (force ||
                !quotes.value[code]?.quote ||
                speechMode.value === 'idle')
            )
              quotes.value = { ...quotes.value, [code]: { quote, error: '' } }
          } catch {
            if (current === generation)
              quotes.value = {
                ...quotes.value,
                [code]: {
                  quote: quotes.value[code]?.quote ?? null,
                  error: '시세를 확인하지 못했어요.',
                },
              }
          }
        }),
      )
    } finally {
      clearTimeout(deadline)
      if (current === generation) busy = false
    }
  }
  watch(
    () => symbols.value.join(','),
    () => void refresh(true),
    { immediate: true },
  )
  const visible = () => {
    if (document.visibilityState === 'visible') void refresh()
  }
  const timer = setInterval(visible, 5000)
  document.addEventListener('visibilitychange', visible)
  onScopeDispose(() => {
    generation++
    controller?.abort()
    clearInterval(timer)
    document.removeEventListener('visibilitychange', visible)
  })
  return { quotes }
}
