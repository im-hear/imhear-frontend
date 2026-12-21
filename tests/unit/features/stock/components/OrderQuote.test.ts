import { createApp, nextTick, type App } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getBars, getQuote } from '@/features/stock/api/market.api'
import { watchQuoteStream } from '@/features/stock/api/quoteStream'
import OrderQuote from '@/features/stock/components/OrderQuote.vue'
import { restQuote, tick } from '../../../../fixtures/stock/fixtures'

vi.mock('@/features/stock/api/market.api', async (original) => ({
  ...(await original<typeof import('@/features/stock/api/market.api')>()),
  getQuote: vi.fn(),
  getBars: vi.fn(),
}))
vi.mock('@/features/stock/api/quoteStream', () => ({
  watchQuoteStream: vi.fn(),
}))

let app: App | undefined
const onPrice = vi.fn()
const stop = vi.fn()
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(restQuote.receivedAt))
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  vi.mocked(watchQuoteStream).mockImplementation((_, __, ___, state) => {
    state('connected')
    return stop
  })
})
afterEach(() => {
  app?.unmount()
  app = undefined
  vi.mocked(getQuote).mockReset()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function mountQuote() {
  const host = document.createElement('div')
  app = createApp(OrderQuote, { symbol: restQuote.symbol, onPrice })
  app.mount(host)
  await vi.advanceTimersByTimeAsync(0)
  return host
}

it('shows a fresh trade with its execution time for the selected symbol', async () => {
  vi.mocked(getQuote).mockResolvedValue(restQuote)
  const host = await mountQuote()
  expect(getQuote).toHaveBeenCalledWith(
    restQuote.symbol,
    expect.any(AbortSignal),
  )
  expect(host.textContent).toContain('현재가')
  expect(host.textContent).toContain('70,000원')
  expect(host.textContent).toContain('체결 시각')
  expect(host.querySelector('time')?.dateTime).toBe(restQuote.asOf)
  expect(onPrice).toHaveBeenLastCalledWith('70000')
  expect(getBars).not.toHaveBeenCalled()
})

it('updates the order price immediately on a newer trade and ignores out-of-order arrivals', async () => {
  vi.mocked(getQuote).mockResolvedValue(restQuote)
  const host = await mountQuote()
  expect(watchQuoteStream).toHaveBeenCalledTimes(1)
  const [symbol, dataset, accept] = vi.mocked(watchQuoteStream).mock.calls[0]!
  expect([symbol, dataset]).toEqual([tick.symbol, tick.dataset])
  accept(tick)
  await nextTick()
  expect(host.textContent).toContain('70,000원')
  onPrice.mockClear()

  // 같은 체결 시각에도 누적 거래량을 포함한 정렬 키가 더 크면 새 체결이다.
  accept({
    ...tick,
    price: '70100',
    orderKey: tick.orderKey.slice(0, -3) + '102',
    sourceEventId: 'b'.repeat(64),
  })
  await nextTick()
  expect(host.textContent).toContain('70,100원')
  expect(onPrice).toHaveBeenCalledWith('70100')
  accept({
    ...tick,
    price: '69900',
    orderKey: tick.orderKey.slice(0, -3) + '101',
    sourceEventId: 'c'.repeat(64),
  })
  await nextTick()
  expect(host.textContent).toContain('70,100원')
  expect(onPrice).toHaveBeenCalledTimes(1)
  expect(getQuote).toHaveBeenCalledTimes(1)
  expect(getBars).not.toHaveBeenCalled()

  app!.unmount()
  app = undefined
  expect(stop).toHaveBeenCalledTimes(1)
})

it('withdraws the current order price on disconnect or when the trade expires', async () => {
  vi.mocked(getQuote).mockResolvedValue(restQuote)
  const host = await mountQuote()
  const state = vi.mocked(watchQuoteStream).mock.calls[0]![3]
  state('reconnecting')
  await nextTick()
  expect(onPrice).toHaveBeenLastCalledWith(undefined)
  state('connected')
  await nextTick()
  expect(onPrice).toHaveBeenLastCalledWith('70000')
  await vi.advanceTimersByTimeAsync(tick.maxAgeSeconds * 1000)
  expect(host.textContent).toContain('마지막 시세')
  expect(onPrice).toHaveBeenLastCalledWith(undefined)
})

it('identifies a delayed trade as the last quote and keeps its price', async () => {
  vi.setSystemTime(new Date('2026-12-10T08:00:00Z'))
  vi.mocked(getQuote).mockResolvedValue({ ...restQuote, status: 'stale' })
  const host = await mountQuote()
  expect(host.textContent).toContain('마지막 시세')
  expect(host.textContent).toContain('70,000원')
  expect(host.textContent).toContain('체결 시각')
  expect(onPrice).not.toHaveBeenCalledWith(expect.any(String))
})

it('labels an unverified REST price with its retrieval time', async () => {
  vi.mocked(getQuote).mockResolvedValue({
    ...restQuote,
    source: 'kiwoom-rest-price',
    status: 'unverified',
    asOf: null,
    orderKey: null,
    sourceEventId: null,
    price: '71200',
  })
  const host = await mountQuote()
  expect(host.textContent).toContain('마지막 시세')
  expect(host.textContent).toContain('71,200원')
  expect(host.textContent).toContain('조회 시각')
  expect(host.textContent).toContain('체결 시각은 제공되지 않아요.')
  expect(host.querySelector('time')?.dateTime).toBe(restQuote.receivedAt)
  expect(onPrice).not.toHaveBeenCalledWith(expect.any(String))
})

it('shows an initial failure without manufacturing a zero price', async () => {
  vi.mocked(getQuote).mockRejectedValue(new Error('offline'))
  const host = await mountQuote()
  expect(host.textContent).toContain('시세를 확인하지 못했어요.')
  expect(host.textContent).not.toMatch(/\d원/)
})

it('retains the previous price and flags the failed refresh', async () => {
  vi.mocked(watchQuoteStream).mockImplementationOnce((_, __, ___, state) => {
    state('failed')
    return stop
  })
  vi.mocked(getQuote)
    .mockResolvedValueOnce(restQuote)
    .mockRejectedValueOnce(new Error('offline'))
  const host = await mountQuote()
  expect(host.textContent).toContain('70,000원')
  await vi.advanceTimersByTimeAsync(5000)
  expect(getQuote).toHaveBeenCalledTimes(2)
  expect(host.textContent).toContain('갱신 실패')
  expect(host.textContent).toContain('마지막 시세')
  expect(host.textContent).toContain('70,000원')
})
