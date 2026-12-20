export type OrderPreview =
  { ok: true; quantity: number; total: string } | { ok: false; error: string }

export function previewOrder(price: string, quantity: string): OrderPreview {
  if (!/^[1-9]\d{0,5}$/.test(quantity))
    return {
      ok: false,
      error: '수량은 1주 이상, 999,999주 이하의 정수로 입력해주세요.',
    }
  if (!/^[1-9]\d*$/.test(price))
    return {
      ok: false,
      error: '가격을 확인할 수 없어요. 시세를 다시 확인해주세요.',
    }
  return {
    ok: true,
    quantity: Number(quantity),
    total: (BigInt(price) * BigInt(quantity)).toString(),
  }
}
