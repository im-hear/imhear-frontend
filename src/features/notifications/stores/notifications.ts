import { computed, ref, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthSession } from '@/features/auth/stores/session'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { useToastStore } from '@/stores/toast'
import { AppError } from '@/lib/http'
import {
  getInbox,
  changeInbox,
  type Direction,
  type Inbox,
  type Settings,
} from '../api/notifications'

export const useNotificationsStore = defineStore('notifications', () => {
  const auth = useAuthSession()
  const list = useWatchlistStore()
  const toast = useToastStore()
  const owner = computed(() => auth.state.member?.id)
  const authenticated = computed(() => !!owner.value)
  const data = shallowRef<Inbox>()
  const saving = ref(false),
    loading = ref(false),
    error = ref('')
  let controller: AbortController | undefined
  let generation = 0
  let pendingSync = false
  async function refresh() {
    if (!authenticated.value || loading.value || saving.value) return false
    const current = generation
    const abort = new AbortController()
    controller = abort
    loading.value = true
    let ok = false
    try {
      await auth.readPrivate(
        (token) => getInbox(token, abort.signal),
        (next) => {
          if (current !== generation || abort.signal.aborted) return
          const old = data.value
          data.value = next
          error.value = ''
          ok = true
          if (
            old &&
            next.items.some(
              (item) =>
                !item.read && !old.items.some((prev) => prev.id === item.id),
            )
          )
            toast.showToast('알림 내역에서 확인해 주세요.', {
              title: '새 알림이 도착했어요',
              icon: 'Bell',
            })
        },
      )
    } catch {
      if (current === generation && !abort.signal.aborted)
        error.value = '알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    } finally {
      if (controller === abort) loading.value = false
    }
    return ok
  }
  async function save(method: string, suffix: string, body?: unknown) {
    if (!data.value || saving.value || !authenticated.value) return false
    controller?.abort()
    loading.value = false
    saving.value = true
    const current = generation
    try {
      await auth.writePrivate((token, csrf) =>
        changeInbox(token, csrf, method, suffix, body),
      )
    } catch (e) {
      if (current === generation)
        error.value =
          e instanceof AppError && e.status === 409
            ? '중복된 조건이나 등록 한도를 확인해 주세요.'
            : '알림 변경을 확인하지 못했어요. 새로고침 후 확인해 주세요.'
      return false
    } finally {
      if (current === generation) saving.value = false
    }
    if (current !== generation) return false
    return refresh()
  }
  function settings(change: Partial<Settings>) {
    const n = data.value
    if (!n) return Promise.resolve(false)
    const options = {
      tradeAlerts: n.tradeAlerts,
      newsAlerts: n.newsAlerts,
      disclosureAlerts: n.disclosureAlerts,
      watched: n.watched,
      ...change,
    }
    if (
      change.newsAlerts !== undefined ||
      change.disclosureAlerts !== undefined
    )
      options.watched =
        options.newsAlerts || options.disclosureAlerts ? [...list.watched] : []
    return save('PUT', '/settings', options)
  }
  watch(
    owner,
    () => {
      generation++
      controller?.abort()
      data.value = undefined
      loading.value = saving.value = pendingSync = false
      error.value = ''
      if (owner.value) void refresh()
    },
    { immediate: true, flush: 'sync' },
  )
  watch(
    () => list.watched.join(','),
    () => {
      if (authenticated.value) pendingSync = true
      void syncWatchlist()
    },
  )
  async function syncWatchlist() {
    const n = data.value
    if (!pendingSync || !n || saving.value || loading.value) return
    pendingSync = false
    if (
      (n.newsAlerts || n.disclosureAlerts) &&
      list.watched.join(',') !== n.watched.join(',')
    ) {
      const current = generation
      if (
        !(await settings({ watched: [...list.watched] })) &&
        generation === current
      )
        toast.showToast('알림 설정에서 관심종목을 다시 확인해 주세요.', {
          icon: 'Bell',
          title: '관심종목 알림 동기화 실패',
        })
    }
  }
  watch([saving, loading], () => void syncWatchlist())
  return {
    authenticated,
    ready: computed(() => !!data.value),
    watched: computed(() => data.value?.watched ?? []),
    syncWatched: () => settings({ watched: [...list.watched] }),
    loading,
    saving,
    error,
    refresh,
    items: computed(() => data.value?.items ?? []),
    rules: computed(() => data.value?.rules ?? []),
    unreadCount: computed(() => data.value?.unreadCount ?? 0),
    tradeAlerts: computed(() => data.value?.tradeAlerts ?? false),
    newsAlerts: computed(() => data.value?.newsAlerts ?? false),
    disclosureAlerts: computed(() => data.value?.disclosureAlerts ?? false),
    addRule: (symbol: string, direction: Direction, target: number) =>
      save('POST', '/rules', { symbol, direction, target }),
    deleteRule: (id: string) =>
      save('DELETE', '/rules/' + encodeURIComponent(id)),
    markRead: (id: string | null) => save('POST', '/read', { id }),
    setTradeAlerts: (tradeAlerts: boolean) => settings({ tradeAlerts }),
    setNewsAlerts: (newsAlerts: boolean) => settings({ newsAlerts }),
    setDisclosureAlerts: (disclosureAlerts: boolean) =>
      settings({ disclosureAlerts }),
  }
})
