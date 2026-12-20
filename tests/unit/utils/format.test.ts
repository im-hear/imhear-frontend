import { describe, expect, it } from 'vitest'
import { formatWon } from '@/utils/format'

describe('financial display', () => {
  it('keeps integer precision above the JavaScript safe integer range', () => {
    expect(formatWon('9007199254740993')).toBe('9,007,199,254,740,993원')
  })
})
