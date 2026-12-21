import { nextTick, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import {
  DocumentApiError,
  getCompanies,
  normalizeCompanyQuery,
  type CompanyMatches,
} from '@/features/news/api/documents.api'

export function useCompanySearch(query: Ref<string>, enabled: Ref<boolean>) {
  const results = shallowRef<CompanyMatches | null>(null),
    loading = ref(false),
    error = ref('')
  let generation = 0,
    controller: AbortController | undefined
  let debounce: ReturnType<typeof setTimeout> | undefined,
    deadline: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  function cancel() {
    generation++
    controller?.abort()
    clearTimeout(debounce)
    clearTimeout(deadline)
    loading.value = false
  }
  function errorMessage(failure: unknown) {
    if (!navigator.onLine) return '인터넷 연결 후 회사명을 다시 검색해주세요.'
    if (failure instanceof DocumentApiError) {
      switch (failure.code) {
        case 'INVALID_COMPANY_QUERY':
        case 'INVALID_DOCUMENT_QUERY':
          return '회사명이나 종목 코드를 100자 이내로 입력해주세요.'
        case 'INTERNAL_ERROR':
          return '서비스에 문제가 생겼어요. 잠시 후 다시 검색해주세요.'
        case 'DOCUMENT_DATA_INVALID':
        case 'INVALID_DOCUMENT_RESPONSE':
          return '검색 결과를 표시하지 못했어요. 잠시 후 다시 검색해주세요.'
      }
    }
    return '회사를 검색하지 못했어요. 다시 검색해주세요.'
  }
  async function search(): Promise<CompanyMatches | undefined> {
    // Flush the input watch before an explicit submit replaces its debounce.
    await nextTick()
    cancel()
    if (disposed || !enabled.value) return
    let text: string
    try {
      text = normalizeCompanyQuery(query.value)
    } catch (failure) {
      error.value = errorMessage(failure)
      return
    }
    error.value = ''
    results.value = null
    if (!navigator.onLine) {
      error.value = errorMessage(null)
      return
    }
    const current = generation,
      request = new AbortController()
    controller = request
    loading.value = true
    const active = () => !disposed && current === generation && enabled.value
    deadline = setTimeout(() => {
      if (!active()) return
      cancel()
      error.value = '회사 검색 시간이 초과됐어요. 다시 검색해주세요.'
    }, 10000)
    try {
      const value = await getCompanies(text, request.signal)
      if (!active()) return
      results.value = value
      return value
    } catch (failure) {
      if (active()) error.value = errorMessage(failure)
    } finally {
      if (active()) {
        clearTimeout(deadline)
        loading.value = false
      }
    }
  }
  watch(
    [query, enabled],
    () => {
      cancel()
      results.value = null
      error.value = ''
      if (!enabled.value || !query.value.trim()) return
      debounce = setTimeout(() => void search(), 300)
    },
    { immediate: true },
  )
  function offline() {
    if (!enabled.value) return
    cancel()
    results.value = null
    error.value = '인터넷 연결 후 회사명을 다시 검색해주세요.'
  }
  function online() {
    if (enabled.value && error.value)
      error.value = '연결됐어요. 회사명을 다시 검색해주세요.'
  }
  window.addEventListener('offline', offline)
  window.addEventListener('online', online)
  onScopeDispose(() => {
    disposed = true
    cancel()
    window.removeEventListener('offline', offline)
    window.removeEventListener('online', online)
  })
  return { results, loading, error, search }
}
