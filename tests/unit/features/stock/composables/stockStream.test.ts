import { effectScope, nextTick, ref } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useStockMarket } from '@/features/stock/composables/useStockMarket'
import {
  speechMode,
  rangePlaybackActive,
} from '@/features/accessibility/stores/audio'
import { tick, restQuote } from '../../../../fixtures/stock/fixtures'
import { FakeEventSource } from '../../../../fixtures/stock/eventSource'
const scopes: ReturnType<typeof effectScope>[] = []
let seedBar = false
let requests: string[]
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-10T00:00:01Z'))
  rangePlaybackActive.value = false
  speechMode.value = 'idle'
  FakeEventSource.instances = []
  requests = []
  seedBar = false
  vi.stubGlobal('EventSource', FakeEventSource)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request) => {
      const url = input.url
      requests.push(url)
      if (url.includes('/bars/')) {
        const u = new URL(url, 'http://local')
        const interval = Number(u.searchParams.get('intervalMinutes'))
        return new Response(
          JSON.stringify({
            schemaVersion: 1,
            dataset: tick.dataset,
            symbol: u.pathname.split('/').at(-1),
            source: interval === 5 ? 'kiwoom-mixed' : 'kiwoom-ticks',
            coverage: 'unknown',
            sample: false,
            bars: seedBar
              ? [
                  {
                    start: tick.asOf,
                    intervalSeconds: interval * 60,
                    open: '70000',
                    high: '70000',
                    low: '70000',
                    close: '70000',
                    volume: 28,
                    observedMinutes: interval === 5 ? 2 : 1,
                    revision: 'a'.repeat(64),
                    source: interval === 5 ? 'kiwoom-mixed' : tick.source,
                    status: 'provisional',
                    coverage: 'unknown',
                  },
                ]
              : [],
            start: u.searchParams.get('start'),
            end: u.searchParams.get('end'),
            intervalMinutes: Number(u.searchParams.get('intervalMinutes')),
          }),
        )
      }
      return new Response(
        JSON.stringify({ ...restQuote, symbol: url.split('/').at(-1) }),
      )
    }),
  )
})
afterEach(() => {
  scopes.forEach((s) => s.stop())
  scopes.length = 0
  rangePlaybackActive.value = false
  speechMode.value = 'idle'
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
async function start() {
  const scope = effectScope()
  scopes.push(scope)
  const symbol = ref('005930'),
    state = scope.run(() => useStockMarket(symbol))!
  await vi.advanceTimersByTimeAsync(0)
  return { scope, symbol, state }
}
const last = () => FakeEventSource.instances.at(-1)!
const update = (seq: number, price = '71000') => ({
  ...tick,
  price,
  orderKey: '20261210000000000000' + String(seq).padStart(16, '0'),
})
it('applies newer same-time trades, rejects duplicate/older snapshots and late REST', async () => {
  const { state } = await start()
  last().message('snapshot', update(101))
  last().message('quote.updated', update(103, '73000'))
  last().message('quote.updated', update(102, '72000'))
  await state.refresh(true)
  expect(state.quote.value?.price).toBe('73000')
  expect(state.quote.value?.orderKey).toBe(update(103).orderKey)
})
it('holds only the newest quote while speaking and applies it on idle', async () => {
  const { state } = await start()
  speechMode.value = 'brief'
  await nextTick()
  last().message('snapshot', update(101))
  last().message('quote.updated', update(102, '72000'))
  expect(state.quote.value?.price).toBe('70000')
  speechMode.value = 'idle'
  await nextTick()
  expect(state.quote.value?.price).toBe('72000')
})
it('polls prices only after a silent stream becomes stale and keeps chart polling independent', async () => {
  const { state } = await start()
  last().message('snapshot', tick)
  await vi.advanceTimersByTimeAsync(25000)
  expect(requests.filter((x) => x.includes('/quotes/'))).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(6000)
  expect(state.quote.value?.status).toBe('stale')
  expect(state.connection.value).toBe('connected')
  expect(requests.filter((x) => x.includes('/quotes/'))).toHaveLength(2)
  expect(requests.filter((x) => x.includes('/bars/')).length).toBeGreaterThan(1)
  expect(state.chart.value?.bars).toEqual([])
})
it('closes the old stream and ignores callbacks after symbol change and unmount', async () => {
  const { scope, symbol, state } = await start(),
    old = last()
  symbol.value = '000660'
  await vi.advanceTimersByTimeAsync(0)
  expect(old.closed).toBe(true)
  old.message('quote.updated', update(999, '99999'))
  expect(state.quote.value?.symbol).toBe('000660')
  scope.stop()
  expect(last().closed).toBe(true)
  const count = FakeEventSource.instances.length
  await vi.advanceTimersByTimeAsync(60000)
  expect(FakeEventSource.instances).toHaveLength(count)
})
it('shows no-data separately from a storage failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ code: 'QUOTE_NOT_FOUND' }), {
          status: 404,
        }),
    ),
  )
  const { state } = await start()
  expect(state.quote.value).toBeNull()
  expect(state.error.value).toBe('아직 수신한 시세가 없어요.')
})
it('keeps the newest stream quote when a pending REST response arrives later', async () => {
  const { state } = await start()
  let resolve!: (r: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn((input: Request) =>
      input.url.includes('/quotes/')
        ? new Promise<Response>((r) => {
            resolve = r
          })
        : Promise.resolve(new Response('{}')),
    ),
  )
  const request = state.refresh(true)
  last().message('snapshot', update(110, '81000'))
  resolve(new Response(JSON.stringify(restQuote)))
  await request
  expect(state.quote.value?.price).toBe('81000')
})
it('rejects a conflicting same-order event without replacing the displayed value', async () => {
  const { state } = await start()
  last().message('snapshot', tick)
  last().message('quote.updated', { ...tick, price: '99999' })
  expect(state.quote.value?.price).toBe('70000')
  expect(state.connection.value).toBe('failed')
  expect(last().closed).toBe(true)
})
it('uses arrival time for subsecond ticks instead of the previous aging timer', async () => {
  const { state } = await start()
  vi.setSystemTime(new Date('2026-12-10T00:00:01.400Z'))
  last().message('snapshot', {
    ...tick,
    asOf: '2026-12-10T00:00:01.350Z',
    orderKey: '202612100000013500000000000000000101',
  })
  expect(state.quote.value?.status).toBe('fresh')
})
it('starts a separate period request when switching away from failed minute bars', async () => {
  const { state } = await start()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 503 })),
  )
  await vi.advanceTimersByTimeAsync(5000)
  expect(state.chartError.value).not.toBe('')
  state.period.value = '3개월'
  await nextTick()
  expect(state.chartError.value).toBe('')
  expect(state.chartLoading.value).toBe(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(state.chartError.value).toContain('장기 차트')
  expect(state.chartLoading.value).toBe(false)
})
it('loads the first chart while an unrelated focus announcement is active', async () => {
  speechMode.value = 'brief'
  const { state } = await start()
  expect(state.chart.value).not.toBeNull()
})

it('keeps SSE quotes live during range introduction while retaining the chart snapshot', async () => {
  const { state } = await start()
  const before = state.chart.value
  rangePlaybackActive.value = true
  speechMode.value = 'brief'
  await nextTick()
  last().message('snapshot', update(104, '74000'))
  last().message('quote.updated', update(105, '75000'))
  expect(state.quote.value?.price).toBe('75000')
  const count = requests.filter((x) => x.includes('/bars/')).length
  await vi.advanceTimersByTimeAsync(5000)
  expect(requests.filter((x) => x.includes('/bars/'))).toHaveLength(count)
  expect(state.chart.value).toBe(before)
  rangePlaybackActive.value = false
  speechMode.value = 'idle'
  await vi.advanceTimersByTimeAsync(5000)
  expect(requests.filter((x) => x.includes('/bars/')).length).toBeGreaterThan(
    count,
  )
})

it('buffers a completed chart request through intro and tone playback, then applies it once', async () => {
  const { state } = await start()
  const before = state.chart.value
  rangePlaybackActive.value = true
  speechMode.value = 'brief'
  await state.refresh(true)
  expect(state.chart.value).toBe(before)
  speechMode.value = 'idle'
  await nextTick()
  expect(state.chart.value).toBe(before)
  last().message('snapshot', update(106, '76000'))
  expect(state.quote.value?.price).toBe('76000')
  rangePlaybackActive.value = false
  await nextTick()
  expect(state.chart.value).not.toBe(before)
  expect(state.chart.value?.dataset).toBe(before?.dataset)
})

const flat = {
  previousClose: '70000',
  previousCloseDate: '2026-12-09',
  previousCloseStatus: 'AVAILABLE',
  changeAmount: '0',
  changeRate: '0.00',
  direction: 'FLAT',
}
function initialFlat() {
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({ ...restQuote, ...flat }),
  )
}
it('keeps the displayed comparison paired with its price through speech and symbol changes', async () => {
  initialFlat()
  const { state, symbol } = await start()
  last().message('snapshot', tick)
  speechMode.value = 'brief'
  await nextTick()
  last().message('quote.updated', { ...update(101), previousClose: '1' })
  expect(state.quote.value?.direction).toBe('FLAT')
  speechMode.value = 'idle'
  await nextTick()
  expect(state.quote.value).toMatchObject({
    price: '71000',
    changeRate: '1.43',
    direction: 'UP',
  })
  last().message('quote.updated', update(102, '69000'))
  expect(state.quote.value).toMatchObject({
    changeRate: '-1.43',
    direction: 'DOWN',
  })
  expect(fetch).toHaveBeenCalledTimes(2)
  symbol.value = '000660'
  expect(state.quote.value).toBeNull()
  await vi.advanceTimersByTimeAsync(0)
  expect(state.quote.value?.previousClose).toBeNull()
})
it('refreshes a reference on reconnect even for the same order key', async () => {
  const { state } = await start()
  last().message('snapshot', tick)
  state.reconnect()
  initialFlat()
  last().message('snapshot', tick)
  await vi.advanceTimersByTimeAsync(0)
  expect(vi.mocked(fetch).mock.calls.at(-1)?.[0]).toMatchObject({
    url: expect.stringContaining('/quotes/005930/snapshot'),
  })
  expect(state.quote.value?.direction).toBe('FLAT')
})
it('clears yesterday’s reference immediately and applies the delayed snapshot to the latest trade once', async () => {
  initialFlat()
  const { state } = await start()
  last().message('snapshot', tick)
  vi.setSystemTime(new Date('2026-12-10T15:00:01Z'))
  let release!: (r: Response) => void
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((r) => {
        release = r
      }),
  )
  const tomorrow = {
    ...tick,
    asOf: '2026-12-10T15:00:00Z',
    receivedAt: '2026-12-10T15:00:01Z',
    orderKey: '202612101500000000000000000000000101',
  }
  last().message('quote.updated', tomorrow)
  expect(state.quote.value?.previousClose).toBeNull()
  last().message('quote.updated', {
    ...tomorrow,
    orderKey: '202612101500000000000000000000000102',
    price: '72000',
  })
  release(
    Response.json({
      ...restQuote,
      ...tomorrow,
      ...flat,
      previousCloseDate: '2026-12-10',
    }),
  )
  await vi.advanceTimersByTimeAsync(0)
  expect(state.quote.value).toMatchObject({
    previousCloseDate: '2026-12-10',
    price: '72000',
    changeAmount: '2000',
    changeRate: '2.86',
  })
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('keeps a recovered price even when the DB comparison request fails', async () => {
  const { state } = await start()
  last().message('snapshot', tick)
  state.reconnect()
  vi.mocked(fetch).mockResolvedValueOnce(new Response('{}', { status: 503 }))
  last().message('snapshot', update(110, '81000'))
  await vi.advanceTimersByTimeAsync(0)
  expect(state.quote.value).toMatchObject({
    price: '81000',
    previousCloseStatus: 'UNAVAILABLE',
    changeRate: null,
  })
  expect(state.error.value).toBe('')
  expect(state.connection.value).toBe('connected')
})
it('accepts corrected reference data on a manual refresh of the same trade', async () => {
  const { state } = await start()
  last().message('snapshot', tick)
  initialFlat()
  await state.refresh(true)
  expect(state.quote.value).toMatchObject({
    direction: 'FLAT',
    previousClose: '70000',
  })
})

it('cancels obsolete history and never polls it with quotes or minute bars', async () => {
  const { state, symbol, scope } = await start()
  const pending: Request[] = []
  vi.mocked(fetch).mockImplementation(
    (req) =>
      new Promise<Response>(() => {
        pending.push(req as Request)
      }),
  )
  state.period.value = '3개월'
  await nextTick()
  expect(pending[0]?.url).toContain('/charts/005930?interval=DAY')
  state.interval.value = 'WEEK'
  await nextTick()
  expect(pending[0]?.signal.aborted).toBe(true)
  expect(pending[1]?.url).toContain('interval=WEEK')
  last().message('snapshot', update(112))
  await vi.advanceTimersByTimeAsync(15000)
  expect(pending).toHaveLength(2)
  symbol.value = '000660'
  expect(pending[1]?.signal.aborted).toBe(true)
  expect(state.history.value).toBeNull()
  scope.stop()
})

it('ignores late day data after the weekly request completes', async () => {
  const { state } = await start()
  let release!: (response: Response) => void
  const response = (interval: string) =>
    Response.json({
      symbol: '005930',
      dataset: tick.dataset,
      schemaVersion: 1,
      interval,
      start: '2026-09-10',
      end: '2026-12-10',
      currency: 'KRW',
      source: 'kiwoom-rest-daily',
      adjusted: false,
      coverage: 'unknown',
      bars: [],
    })
  vi.mocked(fetch)
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve
        }),
    )
    .mockResolvedValueOnce(response('WEEK'))
  state.period.value = '3개월'
  await nextTick()
  state.interval.value = 'WEEK'
  await vi.advanceTimersByTimeAsync(0)
  expect(state.history.value?.interval).toBe('WEEK')
  release(response('DAY'))
  await vi.advanceTimersByTimeAsync(0)
  expect(state.history.value?.interval).toBe('WEEK')
  expect(state.chartError.value).toBe('')
})

it('updates the open candle synchronously without inventing volume or fetching on every trade', async () => {
  seedBar = true
  const { state } = await start()
  const before = requests.length
  last().message('snapshot', update(101))
  last().message('quote.updated', update(103, '74000'))
  last().message('quote.updated', update(104, '69000'))
  last().message('quote.updated', update(102, '90000'))
  expect(state.chart.value?.bars.at(-1)).toMatchObject({
    open: '70000',
    high: '74000',
    low: '69000',
    close: '69000',
    volume: 28,
  })
  expect(requests).toHaveLength(before)
  speechMode.value = 'brief'
  await nextTick()
  last().message('quote.updated', update(105, '72500'))
  expect(state.chart.value?.bars.at(-1)?.close).toBe('69000')
  speechMode.value = 'idle'
  await nextTick()
  expect(state.chart.value?.bars.at(-1)?.close).toBe('72500')
})
it('requests a new candle only once per bucket and never invents a bar from a price', async () => {
  seedBar = true
  const { state } = await start()
  const before = requests.length
  vi.setSystemTime(new Date('2026-12-10T00:01:01Z'))
  const nextMinute = {
    ...tick,
    asOf: '2026-12-10T00:01:00Z',
    receivedAt: '2026-12-10T00:01:01Z',
    orderKey: '202612100001000000000000000000000101',
  }
  last().message('snapshot', tick)
  last().message('quote.updated', nextMinute)
  await vi.advanceTimersByTimeAsync(0)
  last().message('quote.updated', {
    ...nextMinute,
    orderKey: '202612100001000000000000000000000102',
    price: '75000',
  })
  expect(requests).toHaveLength(before + 1)
  expect(state.chart.value?.bars).toHaveLength(1)
  expect(state.chart.value?.bars[0]?.close).toBe('70000')
})

it('uses REST after terminal failure and stops fallback when a fresh stream returns', async () => {
  const { state, scope } = await start()
  last().message('snapshot', tick)
  last().message('stream.error', { retryable: false })
  expect(state.connection.value).toBe('failed')
  const original = globalThis.fetch
  let calls = 0
  vi.stubGlobal('fetch', async (input: Request) => {
    if (!input.url.endsWith('/quotes/005930')) return original(input)
    calls++
    return new Response(
      JSON.stringify({ ...restQuote, ...update(102, '72000') }),
    )
  })
  await vi.advanceTimersByTimeAsync(5000)
  expect(state.quote.value?.price).toBe('72000')
  expect(calls).toBe(1)
  expect(FakeEventSource.instances).toHaveLength(1)
  state.reconnect()
  last().message('snapshot', update(103, '73000'))
  await vi.advanceTimersByTimeAsync(10000)
  expect(state.connection.value).toBe('connected')
  expect(state.quote.value?.price).toBe('73000')
  expect(calls).toBe(1)
  scope.stop()
  await vi.advanceTimersByTimeAsync(60000)
  expect(calls).toBe(1)
})

it('pauses automatic fallback during speech and ignores a late fallback after symbol change', async () => {
  const { state, symbol } = await start()
  last().message('stream.error', { retryable: false })
  speechMode.value = 'brief'
  await vi.advanceTimersByTimeAsync(5000)
  expect(requests.filter((x) => x.includes('/quotes/'))).toHaveLength(1)
  speechMode.value = 'idle'
  const original = globalThis.fetch
  let resolve!: (response: Response) => void
  vi.stubGlobal('fetch', (input: Request) =>
    input.url.endsWith('/quotes/005930')
      ? new Promise<Response>((r) => {
          resolve = r
        })
      : original(input),
  )
  await vi.advanceTimersByTimeAsync(5000)
  expect(resolve).toBeTypeOf('function')
  symbol.value = '000660'
  await vi.advanceTimersByTimeAsync(0)
  resolve(new Response(JSON.stringify({ ...restQuote, ...update(120) })))
  await vi.advanceTimersByTimeAsync(0)
  expect(state.quote.value?.symbol).toBe('000660')
})

it('keeps polling a silent connection after a fresh REST quote until SSE catches up', async () => {
  const { state } = await start()
  last().message('snapshot', tick)
  const original = globalThis.fetch
  const current = {
    ...restQuote,
    price: '74000',
    asOf: '2026-12-10T00:00:30Z',
    receivedAt: '2026-12-10T00:00:30Z',
    orderKey: '202612100000300000000000000000000104',
  }
  let calls = 0
  vi.stubGlobal('fetch', async (input: Request) => {
    if (!input.url.endsWith('/quotes/005930')) return original(input)
    calls++
    return new Response(JSON.stringify(current))
  })
  await vi.advanceTimersByTimeAsync(35000)
  expect(calls).toBe(2)
  expect(state.quote.value?.price).toBe('74000')
  last().message('quote.updated', {
    ...tick,
    price: current.price,
    asOf: current.asOf,
    receivedAt: current.receivedAt,
    orderKey: current.orderKey,
  })
  await vi.advanceTimersByTimeAsync(5000)
  expect(calls).toBe(2)
})

it('uses a seven-day mixed five-minute series and updates one candle without adding volume', async () => {
  seedBar = true
  const { state } = await start()
  state.period.value = '1주'
  await vi.advanceTimersByTimeAsync(0)
  const url = new URL(requests.at(-1)!, 'http://local')
  expect(url.searchParams.get('intervalMinutes')).toBe('5')
  expect(
    Date.parse(url.searchParams.get('end')!) -
      Date.parse(url.searchParams.get('start')!),
  ).toBe(7 * 86400000)
  last().message('snapshot', update(103, '73000'))
  expect(state.chart.value?.bars).toHaveLength(1)
  expect(state.chart.value?.bars[0]).toMatchObject({
    close: '73000',
    high: '73000',
    volume: 28,
  })
  state.period.value = '1일'
  await vi.advanceTimersByTimeAsync(0)
  expect(state.chart.value?.intervalMinutes).toBe(1)
})
