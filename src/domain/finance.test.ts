import { describe, expect, it } from 'vitest'
import { formatWon, previewOrder } from './finance'

describe('financial display and order preview', () => {
  it('keeps integer precision above the JavaScript safe integer range', () => {
    expect(formatWon('9007199254740993')).toBe('9,007,199,254,740,993원')
  })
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
