import { effectScope, nextTick, ref } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { useStockMarket } from '@/features/stock/composables/useStockMarket'
import { getQuote, getBars } from '@/features/stock/api/market.api'
import { speechMode } from '@/features/accessibility/stores/audio'
vi.mock('@/features/stock/api/market.api', async (original) => ({
  ...(await original<typeof import('@/features/stock/api/market.api')>()),
  getQuote: vi.fn(),
  getBars: vi.fn(),
}))
afterEach(() => vi.clearAllMocks())
it('uses the trade timestamp for ticks even if an unrelated chart field is invalid', async () => {
  vi.mocked(getQuote).mockResolvedValue({
    symbol: '005930',
    source: 'kis-ticks',
    asOf: '2026-12-03T00:00:00Z',
    chartAsOf: 'not-a-time',
    dataset: 'live-paper',
    sample: false,
  } as Awaited<ReturnType<typeof getQuote>>)
  vi.mocked(getBars).mockResolvedValue({
    dataset: 'live-paper',
    sample: false,
    bars: [],
  } as unknown as Awaited<ReturnType<typeof getBars>>)
  const scope = effectScope()
  scope.run(() => useStockMarket(ref('005930')))
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(getBars).toHaveBeenCalledWith(
    '005930',
    '2026-12-02T00:01:00.000Z',
    '2026-12-03T00:01:00.000Z',
    1,
    expect.any(AbortSignal),
  )
  scope.stop()
})
it('holds the displayed snapshot while narration is active', async () => {
  vi.mocked(getQuote).mockResolvedValue({
    symbol: '005930',
    asOf: '2026-12-03T00:00:00Z',
    dataset: 'live-paper',
    price: '120',
    status: 'stale',
    sample: false,
  } as Awaited<ReturnType<typeof getQuote>>)
  vi.mocked(getBars).mockResolvedValue({
    dataset: 'live-paper',
    sample: false,
    bars: [],
  } as unknown as Awaited<ReturnType<typeof getBars>>)
  const scope = effectScope()
  const state = scope.run(() => useStockMarket(ref('005930')))!
  await new Promise((resolve) => setTimeout(resolve, 0))
  speechMode.value = 'brief'
  await state.refresh()
  expect(getQuote).toHaveBeenCalledTimes(1)
  speechMode.value = 'idle'
  scope.stop()
})
it('does not let an old stock response overwrite the newly selected stock', async () => {
  const pending: ((v: Awaited<ReturnType<typeof getQuote>>) => void)[] = []
  vi.mocked(getQuote).mockImplementation(
    () => new Promise((resolve) => pending.push(resolve)),
  )
  vi.mocked(getBars).mockResolvedValue({ bars: [] } as unknown as Awaited<
    ReturnType<typeof getBars>
  >)
  const scope = effectScope(),
    symbol = ref('005930')
  const state = scope.run(() => useStockMarket(symbol))!
  symbol.value = '000660'
  await nextTick()
  const value = (code: string) =>
    ({
      symbol: code,
      asOf: '2026-12-03T00:00:00Z',
      dataset: 'live-paper',
      price: '120',
      status: 'stale',
      sample: false,
    }) as Awaited<ReturnType<typeof getQuote>>
  pending[1]!(value('000660'))
  await new Promise((resolve) => setTimeout(resolve, 0))
  pending[0]!(value('005930'))
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(state.quote.value?.symbol).toBe('000660')
  scope.stop()
})
