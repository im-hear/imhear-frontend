import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { watchQuoteStream } from '@/features/stock/api/quoteStream'
import { tick } from '../../../../fixtures/stock/fixtures'
import { FakeEventSource } from '../../../../fixtures/stock/eventSource'
beforeEach(() => {
  vi.useFakeTimers()
  FakeEventSource.instances = []
  vi.stubGlobal('EventSource', FakeEventSource)
  vi.spyOn(Math, 'random').mockReturnValue(0)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
const last = () => FakeEventSource.instances.at(-1)!
it('validates snapshots/updates and stops delivery after disposal', () => {
  const quotes: string[] = [],
    states: string[] = []
  const stop = watchQuoteStream(
    '005930',
    tick.dataset,
    (q) => quotes.push(q.price),
    (s) => states.push(s),
  )
  last().message('snapshot', tick)
  expect(quotes).toEqual(['70000'])
  expect(states.at(-1)).toBe('connected')
  stop()
  last().message('quote.updated', { ...tick, price: '71000' })
  expect(quotes).toEqual(['70000'])
  expect(last().closed).toBe(true)
})
it('bounds repeated short-lived reconnects even when each returns a snapshot', async () => {
  const states: string[] = []
  const stop = watchQuoteStream(
    '005930',
    tick.dataset,
    () => {},
    (s) => states.push(s),
  )
  for (let i = 0; i < 6; i++) {
    last().message('snapshot', tick)
    last().fail()
    await vi.advanceTimersByTimeAsync(1000 * 2 ** i)
  }
  expect(FakeEventSource.instances).toHaveLength(6)
  expect(states.at(-1)).toBe('failed')
  stop()
})
it('times out before the first snapshot and cancels the scheduled retry', async () => {
  const states: string[] = []
  const stop = watchQuoteStream(
    '005930',
    tick.dataset,
    () => {},
    (s) => states.push(s),
  )
  await vi.advanceTimersByTimeAsync(15000)
  expect(states.at(-1)).toBe('reconnecting')
  stop()
  await vi.advanceTimersByTimeAsync(60000)
  expect(FakeEventSource.instances).toHaveLength(1)
})
it('does not automatically retry malformed data or a non-retryable stream error', async () => {
  const states: string[] = []
  const stop = watchQuoteStream(
    '005930',
    tick.dataset,
    () => {},
    (s) => states.push(s),
  )
  last().message('snapshot', { ...tick, symbol: '000660' })
  await vi.advanceTimersByTimeAsync(60000)
  expect(states.at(-1)).toBe('failed')
  expect(FakeEventSource.instances).toHaveLength(1)
  stop()
})
