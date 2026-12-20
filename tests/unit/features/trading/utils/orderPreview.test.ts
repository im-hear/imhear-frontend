import { describe, expect, it } from 'vitest'
import { previewOrder } from '@/features/trading/utils/orderPreview'

describe('order preview', () => {
  it.each(['-1', 'NaN', '1.5', '', '1e3'])(
    'rejects invalid quantity %s',
    (quantity) => {
      expect(previewOrder('72300', quantity).ok).toBe(false)
    },
  )
  it('calculates the estimate without floating point and never approves an order', () => {
    expect(previewOrder('72300', '3')).toEqual({
      ok: true,
      quantity: 3,
      total: '216900',
    })
  })
})
