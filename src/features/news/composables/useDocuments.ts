import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import {
  DocumentApiError,
  getDocuments,
  type DocumentItem,
  type DocumentKind,
} from '@/features/news/api/documents.api'
import { companyHeadlines } from '../utils/companyHeadlines'

function published(item: DocumentItem) {
  return Date.parse(
    item.kind === 'news' ? item.publishedAt : item.publishedDate,
  )
}

async function latestDocuments(
  kind: DocumentKind,
  symbols: string[],
  signal: AbortSignal,
) {
  const pages = await Promise.allSettled(
    symbols.map(async (symbol) => {
      const { items } = await getDocuments(
        kind,
        symbol,
        null,
        signal,
        kind === 'news' ? 100 : 3,
      )
      return kind === 'news' ? companyHeadlines(items, symbol) : items
    }),
  )
  const failed = pages.filter((page) => page.status === 'rejected')
  if (failed.length && failed.length === pages.length) throw failed[0]!.reason
  const seen = new Set<string>()
  const items = pages
    .flatMap((page) => (page.status === 'fulfilled' ? page.value : []))
    .sort(
      (a, b) =>
        published(b) - published(a) ||
        Date.parse(b.collectedAt) - Date.parse(a.collectedAt),
    )
    .filter((item) => {
      const key = item.kind === 'news' ? item.originalUrl : item.receiptNo
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  return { items, partial: failed.length > 0 }
}

export function useDocuments(
  symbol: Ref<string | string[]>,
  kind: Ref<DocumentKind>,
  limit: 3 | 20 | 100 = 20,
) {
  const items = shallowRef<DocumentItem[]>([]),
    error = ref(''),
    loading = ref(false),
    loadingMore = ref(false)
  const nextCursor = ref<string | null>(null),
    online = ref(navigator.onLine)
  const failedAction = ref<'refresh' | 'more' | null>(null)
  const restartRequired = ref(false)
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
      switch (failure.code) {
        case 'INVALID_DOCUMENT_QUERY':
          return '조회 조건을 확인해주세요.'
        case 'INTERNAL_ERROR':
          return '서비스에 문제가 생겼어요. 잠시 후 다시 확인해주세요.'
        case 'DOCUMENT_DATA_INVALID':
        case 'INVALID_DOCUMENT_RESPONSE':
          return '자료를 표시하지 못했어요. 잠시 후 다시 확인해주세요.'
      }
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
    restartRequired.value = false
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
      if (Array.isArray(code)) {
        const result = await latestDocuments(type, code, request.signal)
        if (!active()) return
        items.value = result.items
        if (result.partial)
          error.value = '일부 종목의 소식을 불러오지 못했어요.'
        return
      }
      const result = await getDocuments(
        type,
        code,
        cursor,
        request.signal,
        limit,
      )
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
        const invalidCursor =
          append &&
          failure instanceof DocumentApiError &&
          failure.code === 'INVALID_DOCUMENT_QUERY'
        restartRequired.value = invalidCursor
        failedAction.value = invalidCursor ? 'refresh' : intent
        if (invalidCursor) nextCursor.value = null
        error.value = invalidCursor
          ? '목록을 처음부터 다시 불러와주세요.'
          : message(failure)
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
    restartRequired,
    refresh: () => load(),
    loadMore: () => load(true),
    retry: () => load(failedAction.value === 'more'),
  }
}
