import { onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { authMessage } from '@/features/auth/utils/messages'
import { AppError } from '@/lib/http'
import {
  approveAndExecute,
  getExecution,
  getPending,
  type Execution,
} from '../api/execution'
import type { OrderDraft } from '../api/orders'

type Submission = { draftId: string; receipt?: Execution; draft?: OrderDraft }

function approvalMessage(e: unknown) {
  if (e instanceof AppError) {
    switch (e.code) {
      case 'ORDER_EXECUTION_DISABLED':
        return '이 서버에서는 모의주문 제출이 꺼져 있어요. 초안만 확인할 수 있어요.'
      case 'ORDER_DRAFT_EXPIRED':
        return '초안이 만료됐어요. 조건을 다시 확인해 주세요.'
      case 'ORDER_DRAFT_NOT_FOUND':
        return '저장된 초안을 찾을 수 없어요. 조건을 다시 확인해 주세요.'
      case 'PASSKEY_CANCELLED':
        return '패스키 인증이 취소됐거나 시간이 지났어요. 주문을 보내지 않았어요.'
    }
    if (e.code.startsWith('PASSKEY_')) return authMessage(e)
  }
  return '승인 절차를 완료하지 못했어요. 주문을 보내지 않았어요.'
}

export function useOrderExecution(
  accountId: Ref<string>,
  pending: Ref<Execution | null>,
  onAccessLost: () => void,
) {
  const auth = useAuthSession()
  const submission = shallowRef<Submission>()
  const busy = ref(false),
    error = ref('')
  let active: AbortController | undefined
  let intent: { draftId: string; key: string } | undefined
  function reset() {
    active?.abort()
    active = undefined
    intent = undefined
    busy.value = false
    error.value = ''
    submission.value = undefined
  }
  watch(accountId, reset, { flush: 'sync' })
  watch(
    pending,
    (row) => {
      if (row) submission.value = { draftId: row.draftId, receipt: row }
    },
    { flush: 'sync' },
  )
  onScopeDispose(reset)

  function lostAccess(e: unknown) {
    if (!(e instanceof AppError)) return false
    if (
      e.status === 403 ||
      e.code === 'PAPER_ACCOUNT_NOT_FOUND' ||
      e.code === 'PAPER_ACCOUNT_MISMATCH' ||
      e.code === 'SESSION_CHANGED'
    ) {
      onAccessLost()
      return true
    }
    return false
  }
  async function refresh(signal: AbortSignal) {
    const item = submission.value
    if (!item) return
    try {
      const receipt = await getExecution(
        auth,
        accountId.value,
        item.draftId,
        signal,
      )
      if (!signal.aborted) submission.value = { ...item, receipt }
    } catch (e) {
      if (signal.aborted || lostAccess(e)) return
      error.value =
        e instanceof AppError && e.status === 404
          ? '제출 기록이 아직 보이지 않아요. 실패로 판단해 다시 주문하지 마세요.'
          : '기록을 확인하지 못했어요. 다시 주문하지 말고 키움 모의투자 내역을 확인해 주세요.'
    }
  }
  async function confirm(draft: OrderDraft, signal: AbortSignal) {
    const { draftId, expiresAt } = draft
    const ensureValid = () => {
      if (signal.aborted || draft.accountId !== accountId.value)
        throw new AppError('SESSION_CHANGED')
      if (Date.now() >= Date.parse(expiresAt))
        throw new AppError('ORDER_DRAFT_EXPIRED')
    }
    let sent = false
    try {
      ensureValid()
      const prior = await getPending(auth, accountId.value, signal)
      if (signal.aborted) return
      if (prior) {
        submission.value = { draftId: prior.draftId, receipt: prior }
        return
      }
      ensureValid()
      if (intent?.draftId !== draftId)
        intent = { draftId, key: crypto.randomUUID() }
      const receipt = await approveAndExecute(
        auth,
        accountId.value,
        draftId,
        intent.key,
        signal,
        () => {
          ensureValid()
          sent = true
        },
      )
      if (!signal.aborted) submission.value = { draftId, draft, receipt }
    } catch (e) {
      if (signal.aborted || lostAccess(e)) return
      const code = e instanceof AppError ? e.code : ''
      if (code === 'ORDER_ACCOUNT_BUSY') {
        try {
          const prior = await getPending(auth, accountId.value, signal)
          if (signal.aborted) return
          if (prior) {
            submission.value = { draftId: prior.draftId, receipt: prior }
            return
          }
        } catch (cause) {
          if (signal.aborted || lostAccess(cause)) return
        }
        error.value =
          '계좌에 처리 중인 주문이 있어요. 주문·체결 내역에서 먼저 확인해 주세요.'
        return
      }
      if (!sent && code !== 'ORDER_ALREADY_CLAIMED') {
        error.value = approvalMessage(e)
        return
      }
      // 전송 이후에는 응답 유실과 404 모두 실패의 증거가 아니다. GET만 허용한다.
      submission.value = { draftId, draft }
      await refresh(signal)
    }
  }
  async function run(draft?: OrderDraft) {
    if (busy.value || !accountId.value || (draft && submission.value)) return
    const controller = new AbortController()
    active = controller
    busy.value = true
    error.value = ''
    try {
      if (draft) await confirm(draft, controller.signal)
      else await refresh(controller.signal)
    } finally {
      if (active === controller) {
        busy.value = false
        active = undefined
      }
    }
  }
  return {
    submission,
    busy,
    error,
    submit: (draft: OrderDraft) => run(draft),
    recheck: () => run(),
    reset,
  }
}
