import { effectScope, nextTick, ref } from 'vue'
import { afterEach, it, expect, vi } from 'vitest'
import { getQuote, type MarketQuote } from '@/features/stock/api/market.api'
import { useMarketQuotes } from '@/features/stock/composables/useMarketQuotes'
import { speechMode } from '@/features/accessibility/stores/audio'
vi.mock('@/features/stock/api/market.api', () => ({ getQuote: vi.fn() }))
afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.useRealTimers()
  speechMode.value = 'idle'
})
it('holds list prices during narration and resumes polling afterwards', async () => {
  vi.useFakeTimers()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  vi.mocked(getQuote).mockResolvedValue({
    symbol: '005930',
    price: '190900',
  } as MarketQuote)
  const scope = effectScope()
  scope.run(() => useMarketQuotes(ref(['005930'])))
  await vi.advanceTimersByTimeAsync(0)
  speechMode.value = 'brief'
  await vi.advanceTimersByTimeAsync(5000)
  try {
    expect(getQuote).toHaveBeenCalledTimes(1)
    speechMode.value = 'idle'
    await vi.advanceTimersByTimeAsync(5000)
    expect(getQuote).toHaveBeenCalledTimes(2)
  } finally {
    scope.stop()
  }
})
it('does not publish a late response for a removed list symbol', async () => {
  let resolve!: (quote: MarketQuote) => void
  vi.mocked(getQuote).mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r
      }),
  )
  const scope = effectScope(),
    symbols = ref(['005930'])
  const state = scope.run(() => useMarketQuotes(symbols))!
  symbols.value = []
  await nextTick()
  resolve({ symbol: '005930', price: '190900' } as MarketQuote)
  await new Promise((r) => setTimeout(r, 0))
  expect(state.quotes.value['005930']).toBeUndefined()
  scope.stop()
})
it('keeps unavailable list quotes distinct from a price of zero', async () => {
  vi.mocked(getQuote).mockRejectedValue(new Error('offline'))
  const scope = effectScope()
  const state = scope.run(() => useMarketQuotes(ref(['005930'])))!
  await new Promise((r) => setTimeout(r, 0))
  expect(state.quotes.value['005930']?.quote).toBeNull()
  expect(state.quotes.value['005930']?.error).toBeTruthy()
  scope.stop()
})
