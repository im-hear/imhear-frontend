import { describe, expect, it } from 'vitest'
import { stocks } from './market'
import { quoteNarration } from './quote'
describe('quote narration follows the visible state', () => {
  it.each(['loading', 'unavailable'] as const)(
    'does not read a price while %s',
    (state) => {
      const text = quoteNarration(stocks[0]!, state)
      expect(text).not.toContain('72,300')
    },
  )
  it.each(['stale', 'error'] as const)(
    'announces the previous snapshot as %s',
    (state) => {
      const text = quoteNarration(stocks[0]!, state)
      expect(text).toContain(state === 'stale' ? '지연' : '불러오지 못')
      expect(text).toContain('72,300원')
      expect(text).toContain('10:30 KST')
    },
  )
})
