import { computed, ref, shallowRef, watch, onScopeDispose } from 'vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { listAccounts } from '@/features/portfolio/api/accounts'
import { AppError } from '@/lib/http'
import {
  createDraft,
  getCapacity,
  getDraft,
  type OrderCapacity,
  type OrderDraft,
  type OrderTerms,
} from '../api/orders'

const positive = (value: string) => /^[1-9]\d{0,11}$/.test(value)

export function useOrderDraft(symbol: string, initialSide: OrderTerms['side']) {
  const auth = useAuthSession()
  const state = ref<
    'loading' | 'login' | 'passkey' | 'unlinked' | 'error' | 'ready'
  >('loading')
  const side = ref(initialSide),
    orderType = ref<OrderTerms['orderType']>('LIMIT')
  const price = ref(''),
    quantity = ref('1')
  const capacity = shallowRef<OrderCapacity>(),
    draft = shallowRef<OrderDraft>()
  const expired = ref(false),
    busy = ref(false),
    error = ref('')
  let accountId = '',
    key = '',
    pending: AbortController | undefined,
    timer: number | undefined
  const terms = computed<OrderTerms>(() => ({
    symbol,
    side: side.value,
    orderType: orderType.value,
    limitPrice: orderType.value === 'LIMIT' ? price.value : null,
  }))
  const validPrice = computed(
    () => orderType.value === 'MARKET' || positive(price.value),
  )
  const validQuantity = computed(() => positive(quantity.value))
  const exceeds = computed(
    () =>
      !!capacity.value &&
      validQuantity.value &&
      BigInt(quantity.value) > BigInt(capacity.value.availableQuantity),
  )
  const canCreate = computed(
    () =>
      !!capacity.value &&
      validPrice.value &&
      validQuantity.value &&
      !exceeds.value &&
      !busy.value &&
      !draft.value,
  )

  function edit() {
    window.clearTimeout(timer)
    expired.value = false
    draft.value = undefined
    capacity.value = undefined
    key = ''
    error.value = ''
  }
  function reset() {
    pending?.abort()
    pending = undefined
    busy.value = false
    accountId = ''
    edit()
    side.value = initialSide
    orderType.value = 'LIMIT'
    price.value = ''
    quantity.value = '1'
  }
  watch(
    terms,
    () => {
      pending?.abort()
      pending = undefined
      busy.value = false
      edit()
    },
    { flush: 'sync' },
  )
  watch(
    quantity,
    () => {
      key = ''
      error.value = ''
    },
    { flush: 'sync' },
  )

  function showDraft(value: OrderDraft) {
    draft.value = value
    window.clearTimeout(timer)
    const remaining = Date.parse(value.expiresAt) - Date.now()
    expired.value = remaining <= 0
    if (!expired.value)
      timer = window.setTimeout(() => {
        expired.value = true
      }, remaining)
  }
  async function run(action: 'accounts' | 'capacity' | 'create' | 'check') {
    if (busy.value) return
    const controller = new AbortController()
    const { signal } = controller
    pending = controller
    busy.value = true
    error.value = ''
    try {
      if (action === 'accounts') {
        state.value = 'loading'
        await auth.restore()
        if (signal.aborted) return
        if (!auth.state.member) {
          state.value = 'login'
          return
        }
        await auth.readPrivate(
          (token) => listAccounts(token, signal),
          (rows) => {
            if (signal.aborted) return
            accountId = rows[0]?.accountId ?? ''
            state.value = accountId ? 'ready' : 'unlinked'
          },
        )
        if (!signal.aborted && state.value === 'loading')
          throw new AppError('SESSION_CHANGED')
      } else if (action === 'capacity') {
        capacity.value = undefined
        const result = await getCapacity(auth, accountId, terms.value, signal)
        if (!signal.aborted) capacity.value = result
      } else if (action === 'create') {
        // 응답 유실 시 같은 조건으로 직접 재시도할 때만 키를 재사용한다.
        key ||= crypto.randomUUID()
        const result = await createDraft(
          auth,
          accountId,
          terms.value,
          quantity.value,
          key,
          signal,
        )
        if (!signal.aborted) showDraft(result)
      } else {
        const original = draft.value
        if (!original || expired.value) return
        const result = await getDraft(auth, accountId, original.draftId, signal)
        if (signal.aborted) return
        if (
          (Object.keys(original) as (keyof OrderDraft)[]).some(
            (field) => original[field] !== result[field],
          )
        )
          throw new AppError('INVALID_RESPONSE')
        showDraft(result)
      }
    } catch (e) {
      if (signal.aborted) return
      const status = e instanceof AppError ? e.status : 0
      const code = e instanceof AppError ? e.code : ''
      if (
        status === 401 ||
        status === 403 ||
        code === 'SESSION_CHANGED' ||
        code === 'PAPER_ACCOUNT_MISMATCH' ||
        (status === 404 && code !== 'ORDER_DRAFT_NOT_FOUND')
      ) {
        reset()
        state.value =
          status === 401
            ? 'login'
            : code === 'PASSKEY_REQUIRED'
              ? 'passkey'
              : 'error'
        error.value = '계좌 연결과 접근 권한을 다시 확인해 주세요.'
      } else if (action === 'accounts') {
        state.value = 'error'
        error.value = '모의계좌를 조회하지 못했어요.'
      } else if (
        status === 410 ||
        code === 'ORDER_DRAFT_NOT_FOUND' ||
        status === 409 ||
        status === 422 ||
        status === 400 ||
        // 저장 후 응답 본문이 유실된 경우에도 같은 키로만 재시도한다.
        (code === 'INVALID_RESPONSE' && action !== 'create')
      ) {
        edit()
        error.value =
          status === 410
            ? '초안이 만료됐어요. 한도를 다시 조회해 주세요.'
            : status === 422
              ? '지정가 범위와 주문 가능 한도를 확인하고 다시 조회해 주세요.'
              : '주문 정보를 확인할 수 없어요. 조건을 확인하고 한도를 다시 조회해 주세요.'
      } else {
        error.value =
          action === 'create'
            ? '초안 생성 결과를 확인하지 못했어요. 같은 조건으로 다시 시도해 주세요.'
            : '조회하지 못했어요. 잠시 후 다시 시도해 주세요.'
      }
    } finally {
      if (pending === controller) {
        pending = undefined
        busy.value = false
      }
    }
  }
  watch(
    () => auth.state.member?.id,
    (id, previous) => {
      if (!previous && state.value === 'loading' && busy.value) return
      reset()
      if (id) void run('accounts')
      else state.value = 'login'
    },
    { flush: 'sync' },
  )
  onScopeDispose(reset)
  void run('accounts')
  return {
    state,
    side,
    orderType,
    price,
    quantity,
    capacity,
    draft,
    expired,
    busy,
    error,
    validPrice,
    validQuantity,
    exceeds,
    canCreate,
    edit,
    retry: () => run('accounts'),
    lookup: () => validPrice.value && run('capacity'),
    create: () => canCreate.value && run('create'),
    check: () => run('check'),
  }
}
