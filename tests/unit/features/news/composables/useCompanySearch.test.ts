import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import {
  DocumentApiError,
  getCompanies,
  type CompanyMatches,
} from '@/features/news/api/documents.api'
import { useCompanySearch } from '@/features/news/composables/useCompanySearch'
vi.mock('@/features/news/api/documents.api', async (importOriginal) => {
  const real =
    await importOriginal<typeof import('@/features/news/api/documents.api')>()
  return { ...real, getCompanies: vi.fn() }
})
const matches = (query: string): CompanyMatches => ({
  query,
  items: [{ symbol: '005930', companyName: '삼성전자' }],
  hasMore: false,
})
beforeEach(() => {
  vi.mocked(getCompanies).mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
it('debounces input and rejects late results from a different company query', async () => {
  vi.useFakeTimers()
  let late!: (value: CompanyMatches) => void
  let oldSignal: AbortSignal | undefined
  vi.mocked(getCompanies)
    .mockImplementationOnce((_q, s) => {
      oldSignal = s
      return new Promise((resolve) => {
        late = resolve
      })
    })
    .mockResolvedValue(matches('하이닉스'))
  const query = ref('삼'),
    scope = effectScope()
  const state = scope.run(() => useCompanySearch(query, ref(true)))!
  await vi.advanceTimersByTimeAsync(299)
  expect(getCompanies).not.toHaveBeenCalled()
  query.value = '삼성'
  await nextTick()
  await vi.advanceTimersByTimeAsync(300)
  expect(getCompanies).toHaveBeenCalledTimes(1)
  query.value = '하이닉스'
  await nextTick()
  await vi.advanceTimersByTimeAsync(300)
  expect(oldSignal?.aborted).toBe(true)
  late(matches('삼성'))
  await vi.advanceTimersByTimeAsync(0)
  expect(state.results.value?.query).toBe('하이닉스')
  scope.stop()
})
it('does not search while disabled and times out a stuck request', async () => {
  vi.useFakeTimers()
  const enabled = ref(false),
    scope = effectScope()
  vi.mocked(getCompanies).mockImplementation(() => new Promise(() => {}))
  const state = scope.run(() => useCompanySearch(ref('삼성'), enabled))!
  await vi.advanceTimersByTimeAsync(500)
  expect(getCompanies).not.toHaveBeenCalled()
  enabled.value = true
  await nextTick()
  await vi.advanceTimersByTimeAsync(10300)
  expect(state.loading.value).toBe(false)
  expect(state.error.value).toContain('시간')
  scope.stop()
})
it('distinguishes zero matches from failures and never displays raw errors', async () => {
  const enabled = ref(false),
    scope = effectScope()
  const state = scope.run(() => useCompanySearch(ref('없는회사'), enabled))!
  vi.mocked(getCompanies).mockResolvedValue({
    query: '없는회사',
    items: [],
    hasMore: false,
  })
  enabled.value = true
  expect((await state.search())?.items).toEqual([])
  expect(state.error.value).toBe('')
  vi.mocked(getCompanies).mockRejectedValue(new Error('private-provider-error'))
  await state.search()
  expect(state.error.value).toBeTruthy()
  expect(state.error.value).not.toContain('private-provider-error')
  scope.stop()
})

it.each([
  ['INVALID_DOCUMENT_QUERY', '100자'],
  ['INTERNAL_ERROR', '서비스에 문제가'],
  ['DOCUMENT_DATA_INVALID', '검색 결과를 표시'],
] as const)(
  'handles server %s without suggesting an empty search result',
  async (code, expected) => {
    const enabled = ref(false)
    const scope = effectScope()
    const state = scope.run(() => useCompanySearch(ref('삼성'), enabled))!
    vi.mocked(getCompanies).mockRejectedValue(new DocumentApiError(code))
    enabled.value = true
    await state.search()
    expect(state.error.value).toContain(expected)
    expect(state.results.value).toBeNull()
    scope.stop()
  },
)
