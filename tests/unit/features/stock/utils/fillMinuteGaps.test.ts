import { beforeEach, expect, it, vi } from 'vitest'
import { getBars, type MarketBars } from '@/features/stock/api/market.api'
import { fillMinuteGaps } from '@/features/stock/utils/fillMinuteGaps'

vi.mock('@/features/stock/api/market.api', () => ({ getBars: vi.fn() }))

const at = (minute: number) =>
  new Date(Date.UTC(2026, 11, 22, 0, minute)).toISOString()
const signal = new AbortController().signal

function chart(
  minutes: number[],
  source: MarketBars['source'] = 'kiwoom-ticks',
): MarketBars {
  return {
    symbol: '005930',
    dataset: 'live-kiwoom-paper',
    intervalMinutes: 1,
    schemaVersion: 1,
    coverage: 'unknown',
    sample: false,
    source,
    start: at(0),
    end: at(70),
    bars: minutes.map((m) => ({
      start: at(m),
      source,
      intervalSeconds: 60,
      open: '180000',
      high: '181000',
      low: '179000',
      close: '180500',
      volume: m,
      observedMinutes: 1,
      revision: 'a'.repeat(64),
      status: 'provisional',
      coverage: 'unknown',
    })),
  }
}

beforeEach(() => {
  vi.mocked(getBars).mockReset()
})

it('fills internal gaps with actual minute bars only, preserving prices, volumes and sources', async () => {
  const input = chart([15, 16, 18, 20])
  const rest = chart([17], 'kiwoom-rest-minute')
  vi.mocked(getBars).mockImplementation(async (_, start, end) => ({
    ...rest,
    start,
    end,
    bars: rest.bars.filter((b) => b.start === start),
  }))
  const result = await fillMinuteGaps(input, signal)
  expect(getBars).toHaveBeenCalledTimes(2)
  for (const m of [17, 19])
    expect(getBars).toHaveBeenCalledWith('005930', at(m), at(m + 1), 1, signal)
  expect(result.source).toBe('kiwoom-ticks')
  expect(result.bars).toEqual([
    ...chart([15, 16]).bars,
    ...rest.bars,
    ...chart([18, 20]).bars,
  ])
  expect(input).toEqual(chart([15, 16, 18, 20]))
})

it('limits requests to the latest three internal gaps and skips gaps longer than thirty minutes', async () => {
  vi.mocked(getBars).mockRejectedValue(new Error('unavailable'))
  const input = chart([0, 2, 4, 6, 37, 69])
  expect(await fillMinuteGaps(input, signal)).toEqual(input)
  expect(
    vi
      .mocked(getBars)
      .mock.calls.map(([, start]) => start)
      .sort(),
  ).toEqual([3, 5, 7].map(at))
})

it('does not fetch for samples, other providers, hourly charts or aborted requests', async () => {
  const input = chart([15, 18])
  for (const value of [
    { ...input, sample: true },
    chart([15, 18], 'kis-ticks'),
    chart([15, 18], 'kiwoom-rest-minute'),
    { ...input, intervalMinutes: 60 },
  ])
    expect(await fillMinuteGaps(value, signal)).toEqual(value)
  await fillMinuteGaps(input, AbortSignal.abort())
  expect(getBars).not.toHaveBeenCalled()
})

it('ignores a different dataset or a tick response instead of combining unrelated sources', async () => {
  const input = chart([15, 17])
  for (const response of [
    chart([16]),
    { ...chart([16], 'kiwoom-rest-minute'), dataset: 'live-kiwoom-real' },
  ]) {
    vi.mocked(getBars).mockResolvedValue({
      ...response,
      start: at(16),
      end: at(17),
    })
    expect(await fillMinuteGaps(input, signal)).toEqual(input)
  }
})

it('reuses completed gap requests between polls and prioritizes late ticks', async () => {
  const cache = new Map()
  const input = chart([15, 17])
  vi.mocked(getBars).mockResolvedValue({
    ...chart([16], 'kiwoom-rest-minute'),
    start: at(16),
    end: at(17),
  })
  const first = await fillMinuteGaps(input, signal, cache)
  expect(first.bars).toHaveLength(3)
  expect(await fillMinuteGaps(input, signal, cache)).toEqual(first)
  const complete = chart([15, 16, 17])
  expect(await fillMinuteGaps(complete, signal, cache)).toEqual(complete)
  expect(getBars).toHaveBeenCalledTimes(1)
})
