import { computed, ref, shallowRef, watch, onScopeDispose } from 'vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { AppError } from '@/lib/http'
import {
  clearDraftKey,
  draftRecoverySlot,
  readDraftKey,
  writeDraftKey,
} from './draftRecovery'
import {
  createDraft,
  getCapacity,
  getDraft,
  type OrderCapacity,
  type OrderDraft,
  type OrderTerms,
} from '../api/orders'

const positive = (value: string) => /^[1-9]\d{0,11}$/.test(value)

export function useOrderDraft(
  accountId: string,
  symbol: string,
  initialSide: OrderTerms['side'],
  onAccessLost: () => void,
  initial?: {
    quantity?: string
    orderType?: 'MARKET' | 'LIMIT'
    limitPrice?: string
  },
) {
  const auth = useAuthSession()
  const side = ref(initialSide),
    orderType = ref<OrderTerms['orderType'] | undefined>(
      initial ? initial.orderType : 'LIMIT',
    )
  const price = ref(initial?.limitPrice ?? ''),
    quantity = ref(initial?.quantity ?? '1')
  const capacity = shallowRef<OrderCapacity>(),
    draft = shallowRef<OrderDraft>()
  const expired = ref(false),
    busy = ref(false),
    error = ref('')
  let pending: AbortController | undefined, timer: number | undefined
  const terms = computed<OrderTerms | undefined>(() =>
    orderType.value
      ? {
          symbol,
          side: side.value,
          orderType: orderType.value,
          limitPrice: orderType.value === 'LIMIT' ? price.value : null,
        }
      : undefined,
  )
  const validPrice = computed(
    () =>
      orderType.value === 'MARKET' ||
      (orderType.value === 'LIMIT' && positive(price.value)),
  )
  const validQuantity = computed(() => positive(quantity.value))
  const slot = computed(() => {
    const memberId = auth.state.member?.id
    return memberId && terms.value && validPrice.value && validQuantity.value
      ? draftRecoverySlot(memberId, accountId, terms.value, quantity.value)
      : undefined
  })
  const recoveryVersion = ref(0)
  const recoveryKey = computed(() => {
    void recoveryVersion.value
    return slot.value ? readDraftKey(slot.value) : undefined
  })
  const recovering = computed(() => !!recoveryKey.value && !draft.value)
  const exceeds = computed(
    () =>
      !!capacity.value &&
      validQuantity.value &&
      BigInt(quantity.value) > BigInt(capacity.value.availableQuantity),
  )
  const canCreate = computed(
    () =>
      validPrice.value &&
      validQuantity.value &&
      (!!recoveryKey.value || (!!capacity.value && !exceeds.value)) &&
      !busy.value &&
      !draft.value,
  )

  function edit() {
    window.clearTimeout(timer)
    expired.value = false
    draft.value = undefined
    capacity.value = undefined
    error.value = ''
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
  async function run(
    action: 'capacity' | 'create' | 'check' | 'resume',
    draftId?: string,
  ) {
    if (busy.value) return
    const controller = new AbortController()
    const { signal } = controller
    pending = controller
    busy.value = true
    error.value = ''
    let creation: { slot: string; key: string } | undefined
    try {
      if (action === 'resume' && draftId) {
        const result = await getDraft(auth, accountId, draftId, signal)
        if (signal.aborted) return
        if (result.symbol !== symbol || result.side !== initialSide)
          throw new AppError('INVALID_RESPONSE')
        showDraft(result)
      } else if (action === 'capacity') {
        if (!terms.value) return
        capacity.value = undefined
        const result = await getCapacity(auth, accountId, terms.value, signal)
        if (!signal.aborted) capacity.value = result
      } else if (action === 'create') {
        if (!terms.value) return
        const target = slot.value
        if (!target) throw new AppError('SESSION_CHANGED')
        const key = recoveryKey.value ?? crypto.randomUUID()
        if (!writeDraftKey(target, key)) {
          error.value =
            '초안 복구 정보를 저장할 수 없어요. 브라우저 저장 설정을 확인해 주세요.'
          return
        }
        creation = { slot: target, key }
        recoveryVersion.value++
        const result = await createDraft(
          auth,
          accountId,
          terms.value,
          quantity.value,
          key,
          signal,
        )
        if (!signal.aborted && slot.value === target) {
          clearDraftKey(target, key)
          recoveryVersion.value++
          showDraft(result)
        }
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
        edit()
        onAccessLost()
      } else if (
        status === 410 ||
        code === 'ORDER_DRAFT_NOT_FOUND' ||
        status === 409 ||
        status === 422 ||
        status === 400 ||
        // 저장 후 응답 본문이 유실된 경우에도 같은 키로만 재시도한다.
        (code === 'INVALID_RESPONSE' && action !== 'create')
      ) {
        if (creation && status !== 409) {
          clearDraftKey(creation.slot, creation.key)
          recoveryVersion.value++
        }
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
  onScopeDispose(() => {
    pending?.abort()
    window.clearTimeout(timer)
  })
  return {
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
    recovering,
    edit,
    lookup: () => validPrice.value && run('capacity'),
    create: () => canCreate.value && run('create'),
    check: () => run('check'),
    resume: (draftId: string) => run('resume', draftId),
  }
}
