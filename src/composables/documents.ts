import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import {
  DocumentApiError,
  getDocuments,
  type DocumentItem,
  type DocumentKind,
} from '../api/documents'

export function useDocuments(symbol: Ref<string>, kind: Ref<DocumentKind>) {
  const items = shallowRef<DocumentItem[]>([]),
    error = ref(''),
    loading = ref(false),
    loadingMore = ref(false)
  const nextCursor = ref<string | null>(null),
    online = ref(navigator.onLine)
  const failedAction = ref<'refresh' | 'more' | null>(null)
  const busy = computed(() => loading.value || loadingMore.value)
  let generation = 0,
    controller: AbortController | undefined,
    deadline: ReturnType<typeof setTimeout> | undefined
  const seen = new Set<string>()
  function stop() {
    generation++
    controller?.abort()
    clearTimeout(deadline)
    loading.value = false
    loadingMore.value = false
  }
  function message(failure: unknown): string {
    if (failure instanceof DocumentApiError) {
      if (failure.code === 'INVALID_DOCUMENT_QUERY')
        return '종목 코드를 확인해주세요.'
      if (
        ['DOCUMENT_DATA_INVALID', 'INVALID_DOCUMENT_RESPONSE'].includes(
          failure.code,
        )
      )
        return '자료 형식을 확인하지 못했어요. 다시 시도해주세요.'
    }
    return '자료를 불러오지 못했어요. 다시 시도해주세요.'
  }
  async function load(append = false) {
    if (append && (busy.value || !nextCursor.value)) return
    stop()
    const current = generation,
      code = symbol.value,
      type = kind.value,
      cursor = append ? nextCursor.value : null
    const intent = append ? 'more' : 'refresh'
    if (!append) {
      items.value = []
      nextCursor.value = null
      seen.clear()
    }
    error.value = ''
    failedAction.value = null
    if (!online.value) {
      failedAction.value = intent
      return
    }
    const request = new AbortController()
    controller = request
    loading.value = !append
    loadingMore.value = append
    const active = () => current === generation
    deadline = setTimeout(() => {
      if (!active()) return
      stop()
      failedAction.value = intent
      error.value = '조회 시간이 초과됐어요. 다시 시도해주세요.'
    }, 10000)
    try {
      const result = await getDocuments(type, code, cursor, request.signal)
      if (!active()) return
      if (
        result.nextCursor &&
        (result.nextCursor === cursor || seen.has(result.nextCursor))
      )
        throw new DocumentApiError('INVALID_DOCUMENT_RESPONSE')
      items.value = [
        ...new Map(
          [...items.value, ...result.items].map((item) => [item.id, item]),
        ).values(),
      ]
      nextCursor.value = result.nextCursor
      if (result.nextCursor) seen.add(result.nextCursor)
    } catch (failure) {
      if (active()) {
        failedAction.value = intent
        error.value = message(failure)
      }
    } finally {
      if (active()) {
        clearTimeout(deadline)
        loading.value = false
        loadingMore.value = false
      }
    }
  }
  function connectivity() {
    const wasOnline = online.value
    online.value = navigator.onLine
    if (!online.value) {
      // An idle outage is connectivity state, not a failed pagination request.
      const interrupted = loadingMore.value
        ? 'more'
        : loading.value
          ? 'refresh'
          : null
      stop()
      if (interrupted) failedAction.value = interrupted
    } else if (!wasOnline && failedAction.value && !error.value) {
      error.value = '연결됐어요. 다시 시도해주세요.'
    }
  }
  window.addEventListener('online', connectivity)
  window.addEventListener('offline', connectivity)
  watch([symbol, kind], () => void load(), { immediate: true })
  onScopeDispose(() => {
    stop()
    window.removeEventListener('online', connectivity)
    window.removeEventListener('offline', connectivity)
  })
  return {
    items,
    error,
    loading,
    loadingMore,
    busy,
    online,
    nextCursor,
    failedAction,
    refresh: () => load(),
    loadMore: () => load(true),
    retry: () => load(failedAction.value === 'more'),
  }
}
