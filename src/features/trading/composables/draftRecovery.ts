import type { OrderTerms } from '../api/orders'

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function draftRecoverySlot(
  memberId: string,
  accountId: string,
  terms: OrderTerms,
  quantity: string,
) {
  return (
    'imhear.draft.pending.v1:' +
    JSON.stringify([
      memberId,
      accountId,
      terms.symbol,
      terms.side,
      terms.orderType,
      terms.limitPrice,
      quantity,
    ])
  )
}

export function readDraftKey(slot: string) {
  try {
    const value = sessionStorage.getItem(slot)
    return value && uuid.test(value) ? value : undefined
  } catch {
    return undefined
  }
}

export function writeDraftKey(slot: string, key: string) {
  try {
    sessionStorage.setItem(slot, key)
    return true
  } catch {
    return false
  }
}

export function clearDraftKey(slot: string, key: string) {
  try {
    if (sessionStorage.getItem(slot) === key) sessionStorage.removeItem(slot)
  } catch {
    // Storage can become unavailable during navigation.
  }
}
