import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useDocuments } from '@/features/news/composables/useDocuments'
import {
  DocumentApiError,
  getDocuments,
  type DocumentPage,
} from '@/features/news/api/documents.api'
import { newsFixture, documentPage } from '../../../../fixtures/news/documents'
vi.mock('@/features/news/api/documents.api', async (importOriginal) => {
  const real =
    await importOriginal<typeof import('@/features/news/api/documents.api')>()
  return { ...real, getDocuments: vi.fn() }
})
const turn = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
function page(
  letter = 'a',
  cursor: string | null = null,
  symbol = '005930',
): DocumentPage {
  return {
    ...documentPage([], cursor, symbol),
    items: [{ ...newsFixture(letter, symbol), kind: 'news' }],
  }
}
beforeEach(() => {
  vi.mocked(getDocuments).mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
it('aborts superseded requests and ignores their late results', async () => {
  let late!: (page: DocumentPage) => void
  let oldSignal: AbortSignal | undefined
  vi.mocked(getDocuments)
    .mockImplementationOnce((_kind, _symbol, _cursor, signal) => {
      oldSignal = signal
      return new Promise((resolve) => {
        late = resolve
      })
    })
    .mockResolvedValue(page('b', null, '000660'))
  const scope = effectScope(),
    symbol = ref('005930')
  const state = scope.run(() => useDocuments(symbol, ref('news')))!
  symbol.value = '000660'
  await nextTick()
  await turn()
  late(page())
  await turn()
  expect(oldSignal?.aborted).toBe(true)
  expect(state.items.value[0]?.symbol).toBe('000660')
  scope.stop()
})
it('deduplicates pages, preserves rows on next-page failure, and blocks repeated cursors', async () => {
  vi.mocked(getDocuments).mockResolvedValueOnce(page('a', 'one'))
  const scope = effectScope(),
    state = scope.run(() => useDocuments(ref('005930'), ref('news')))!
  await turn()
  vi.mocked(getDocuments).mockRejectedValueOnce(new Error('offline'))
  await state.loadMore()
  expect(state.items.value).toHaveLength(1)
  expect(state.error.value).toBeTruthy()
  vi.mocked(getDocuments).mockResolvedValueOnce({
    ...page('b', 'two'),
    items: [...page().items, ...page('b').items],
  })
  await state.loadMore()
  expect(state.items.value).toHaveLength(2)
  vi.mocked(getDocuments).mockResolvedValueOnce(page('c', 'two'))
  await state.loadMore()
  expect(state.items.value).toHaveLength(2)
  expect(state.error.value).toBeTruthy()
  scope.stop()
})
it('times out even if a late request ignores abort and disposes pending work', async () => {
  vi.useFakeTimers()
  let late!: (page: DocumentPage) => void
  let signal: AbortSignal | undefined
  vi.mocked(getDocuments).mockImplementation((_k, _s, _c, s) => {
    signal = s
    return new Promise((resolve) => {
      late = resolve
    })
  })
  const scope = effectScope(),
    state = scope.run(() => useDocuments(ref('005930'), ref('news')))!
  await vi.advanceTimersByTimeAsync(10000)
  expect(state.loading.value).toBe(false)
  expect(state.error.value).toContain('시간')
  expect(signal?.aborted).toBe(true)
  late(page())
  await vi.advanceTimersByTimeAsync(0)
  expect(state.items.value).toHaveLength(0)
  scope.stop()
})

it('keeps connectivity separate from an idle loaded page', async () => {
  const network = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  vi.mocked(getDocuments).mockResolvedValue(page('a', 'one'))
  const scope = effectScope(),
    state = scope.run(() => useDocuments(ref('005930'), ref('news')))!
  await turn()
  network.mockReturnValue(false)
  window.dispatchEvent(new Event('offline'))
  expect(state.online.value).toBe(false)
  expect(state.error.value).toBe('')
  expect(state.failedAction.value).toBeNull()
  network.mockReturnValue(true)
  window.dispatchEvent(new Event('online'))
  expect(state.online.value).toBe(true)
  expect(state.error.value).toBe('')
  expect(getDocuments).toHaveBeenCalledTimes(1)
  scope.stop()
})
it('retries only the interrupted next-page request after reconnecting', async () => {
  const network = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  vi.mocked(getDocuments)
    .mockResolvedValueOnce(page('a', 'one'))
    .mockImplementationOnce(() => new Promise(() => {}))
  const scope = effectScope(),
    state = scope.run(() => useDocuments(ref('005930'), ref('news')))!
  await turn()
  void state.loadMore()
  network.mockReturnValue(false)
  window.dispatchEvent(new Event('offline'))
  network.mockReturnValue(true)
  window.dispatchEvent(new Event('online'))
  expect(state.failedAction.value).toBe('more')
  vi.mocked(getDocuments).mockResolvedValueOnce(page('b'))
  await state.retry()
  expect(getDocuments).toHaveBeenLastCalledWith(
    'news',
    '005930',
    'one',
    expect.any(AbortSignal),
    20,
  )
  expect(state.items.value).toHaveLength(2)
  scope.stop()
})

it('restarts invalid pagination from the first page without an automatic retry', async () => {
  vi.mocked(getDocuments).mockResolvedValueOnce(page('a', 'one'))
  const scope = effectScope()
  const state = scope.run(() => useDocuments(ref('005930'), ref('news')))!
  await turn()
  vi.mocked(getDocuments).mockRejectedValueOnce(
    new DocumentApiError('INVALID_DOCUMENT_QUERY'),
  )
  await state.loadMore()
  expect(state.items.value).toHaveLength(1)
  expect(state.failedAction.value).toBe('refresh')
  expect(state.error.value).toContain('처음부터')
  expect(getDocuments).toHaveBeenCalledTimes(2)
  vi.mocked(getDocuments).mockResolvedValueOnce(page('b'))
  await state.retry()
  expect(getDocuments).toHaveBeenLastCalledWith(
    'news',
    '005930',
    null,
    expect.any(AbortSignal),
    20,
  )
  expect(state.items.value[0]?.id).toBe(page('b').items[0]?.id)
  scope.stop()
})

it.each([
  ['INTERNAL_ERROR', '서비스에 문제가'],
  ['DOCUMENT_DATA_INVALID', '자료를 표시'],
] as const)(
  'presents a safe distinct message for %s',
  async (code, expected) => {
    vi.mocked(getDocuments).mockRejectedValue(new DocumentApiError(code))
    const scope = effectScope()
    const state = scope.run(() => useDocuments(ref('005930'), ref('news')))!
    await turn()
    expect(state.error.value).toContain(expected)
    expect(state.items.value).toHaveLength(0)
    scope.stop()
  },
)

it('does not automatically retry even when the server marks a read as retryable', async () => {
  vi.useFakeTimers()
  vi.mocked(getDocuments).mockRejectedValue(
    new DocumentApiError('DOCUMENTS_UNAVAILABLE', 503, true),
  )
  const scope = effectScope()
  const state = scope.run(() => useDocuments(ref('005930'), ref('news')))!
  await vi.advanceTimersByTimeAsync(60000)
  expect(getDocuments).toHaveBeenCalledTimes(1)
  expect(state.error.value).toContain('불러오지 못했어요')
  expect(state.loading.value).toBe(false)
  scope.stop()
})
