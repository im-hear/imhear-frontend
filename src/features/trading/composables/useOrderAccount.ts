import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { listAccounts } from '@/features/portfolio/api/accounts'
import { AppError } from '@/lib/http'
import { getPending, type Execution } from '../api/execution'

export function useOrderAccount() {
  const auth = useAuthSession()
  const state = ref<
    'loading' | 'login' | 'passkey' | 'unlinked' | 'error' | 'ready'
  >('loading')
  const accountId = ref('')
  const pending = shallowRef<Execution | null>(null)
  let controller: AbortController | undefined
  function clear() {
    controller?.abort()
    accountId.value = ''
    pending.value = null
  }
  async function load() {
    clear()
    controller = new AbortController()
    const { signal } = controller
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
          id = rows[0]?.accountId ?? null
        },
      )
      if (signal.aborted) return
      if (id === undefined) throw new AppError('SESSION_CHANGED')
      if (!id) {
        state.value = 'unlinked'
        return
      }
      const outstanding = await getPending(auth, id, signal)
      if (signal.aborted) return
      accountId.value = id
      pending.value = outstanding
      state.value = 'ready'
    } catch (e) {
      if (signal.aborted) return
      state.value =
        e instanceof AppError && e.status === 401
          ? 'login'
          : e instanceof AppError && e.code === 'PASSKEY_REQUIRED'
            ? 'passkey'
            : 'error'
    }
  }
  watch(
    () => auth.state.member?.id,
    (id, previous) => {
      if (!previous && state.value === 'loading') return
      clear()
      if (id) void load()
      else state.value = 'login'
    },
    { flush: 'sync' },
  )
  onScopeDispose(clear)
  void load()
  return { state, accountId, pending, load }
}
