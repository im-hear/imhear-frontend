import { describe, expect, it } from 'vitest'
import { currentQuoteAnswer } from '@/features/agent/utils/currentQuoteAnswer'

const route = { intent: 'MARKET', symbol: '005930' }
const price = {
  name: 'price',
  value: '73100',
  unit: 'KRW',
  asOf: '2026-12-22T06:25:12Z',
}
const market = (facts: unknown[], status = 'SUCCESS', symbol = '005930') => ({
  status,
  symbol,
  result: { facts },
})

describe('current quote answers', () => {
  it('reads the verified amount and the Korean local timestamp', () => {
    const answer = currentQuoteAnswer(route, market([price]))
    expect(answer).toContain('삼성전자 현재가는 73,100원이에요.')
    expect(answer).toMatch(/한국 시간 12월 22일.*3:25:12 기준이에요/)
  })

  it.each([
    market([price], 'PARTIAL'),
    market([price], 'SUCCESS', '000660'),
    market([price, { name: 'period_change_rate', value: '1.23' }]),
    market([{ ...price, value: '0' }]),
    market([{ ...price, unit: 'USD' }]),
    market([{ ...price, asOf: 'invalid' }]),
    market([price, price]),
  ])(
    'retains the original interpretation when facts cannot describe a current quote',
    (result) => {
      expect(currentQuoteAnswer(route, result)).toBeUndefined()
    },
  )
})
