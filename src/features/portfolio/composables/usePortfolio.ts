import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { AppError } from '@/lib/http'
import {
  listAccounts,
  getBalance,
  getHoldings,
  type AccountBalance,
  type AccountHoldings,
} from '../api/accounts'

type State =
  'loading' | 'login' | 'passkey' | 'unlinked' | 'connected' | 'error'

function failure(error: unknown) {
  if (error instanceof AppError) {
    switch (error.code) {
      case 'PAPER_ACCOUNT_DISABLED':
        return '이 서버에서는 모의계좌 조회를 사용할 수 없어요.'
      case 'PAPER_ACCOUNT_MISMATCH':
      case 'PAPER_ACCOUNT_NOT_FOUND':
        return '계좌 연결 정보를 확인해 주세요.'
      case 'REQUEST_TIMEOUT':
        return '조회 시간이 길어지고 있어요. 다시 시도해 주세요.'
      case 'NETWORK_ERROR':
        return '네트워크 연결을 확인해 주세요.'
    }
  }
  return '조회에 실패했어요. 잠시 후 다시 시도해 주세요.'
}

export function usePortfolio(detail: boolean) {
  const auth = useAuthSession()
  const state = ref<State>('loading')
  const busy = ref(false)
  const balance = shallowRef<AccountBalance>()
  const positions = shallowRef<AccountHoldings>()
  const error = ref('')
  let pending: AbortController | undefined
  function clear() {
    balance.value = undefined
    positions.value = undefined
    error.value = ''
  }
  function reset() {
    pending?.abort()
    pending = undefined
    busy.value = false
    clear()
  }
  async function load() {
    if (busy.value) return
    clear()
    const controller = new AbortController()
    pending = controller
    const { signal } = controller
    busy.value = true
    state.value = 'loading'
    try {
      await auth.restore()
      if (signal.aborted) return
      if (!auth.state.member) {
        state.value = 'login'
        return
      }
      let id: string | null | undefined
      await auth.readPrivate(
        (token) => listAccounts(token, signal),
        (rows) => {
          if (signal.aborted) return
          id = rows[0]?.accountId ?? null
          if (!id) state.value = 'unlinked'
        },
      )
      if (signal.aborted || id === null) return
      const accountId = id
      if (!accountId) throw new AppError('SESSION_CHANGED')
      await auth.readPrivate(
        (token) => getBalance(token, accountId, signal),
        (data) => {
          if (signal.aborted) return
          balance.value = data
          state.value = 'connected'
        },
      )
      if (signal.aborted) return
      if (!balance.value) throw new AppError('SESSION_CHANGED')
      if (!detail) return
      await auth.readPrivate(
        (token) => getHoldings(token, accountId, signal),
        (data) => {
          if (!signal.aborted) positions.value = data
        },
      )
      if (!signal.aborted && !positions.value)
        throw new AppError('SESSION_CHANGED')
    } catch (e) {
      if (signal.aborted) return
      if (e instanceof AppError && e.code === 'PASSKEY_REQUIRED') {
        clear()
        state.value = 'passkey'
      } else if (e instanceof AppError && e.status === 401) {
        clear()
        state.value = 'login'
      } else {
        if (
          e instanceof AppError &&
          (e.status === 403 ||
            e.status === 404 ||
            e.code === 'PAPER_ACCOUNT_MISMATCH')
        )
          clear()
        if (!balance.value) state.value = 'error'
        error.value = failure(e)
      }
    } finally {
      if (pending === controller) {
        busy.value = false
        pending = undefined
      }
    }
  }
  watch(
    () => auth.state.member?.id,
    (id, old) => {
      if (!old && busy.value) return
      reset()
      if (id) void load()
      else state.value = 'login'
    },
    { flush: 'sync' },
  )
  onScopeDispose(reset)
  void load()
  return { state, busy, balance, positions, error, load }
}
