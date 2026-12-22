import { describe, expect, it } from 'vitest'
import { orderHandoff } from '@/features/agent/utils/orderHandoff'

describe('agent order handoff', () => {
  it('keeps the explicit terms of a limit sell', () => {
    const order = orderHandoff('NAVER 2주 200,000원 지정가 매도 초안')
    expect(order?.side).toBe('sell')
    expect(Object.fromEntries(order!.params)).toEqual({
      side: 'sell',
      handoff: '1',
      quantity: '2',
      orderType: 'LIMIT',
      limitPrice: '200000',
    })
  })

  it('leaves unstated quantity and price blank', () => {
    const order = orderHandoff('NAVER 시장가 매수 초안')
    expect(order?.params.get('orderType')).toBe('MARKET')
    expect(order?.params.get('quantity')).toBeNull()
    expect(order?.params.get('limitPrice')).toBeNull()
  })

  it('keeps a price spoken in units of ten thousand won', () => {
    const order = orderHandoff('삼성전자 2주를 지정가 7만 원에 매수')
    expect(order?.params.get('limitPrice')).toBe('70000')
    expect(order?.params.get('quantity')).toBe('2')
  })

  it('does not mistake a fragment of a compound amount for the limit price', () => {
    expect(orderHandoff('삼성전자 2주 지정가 7만 5000원 매수')).toBeUndefined()
  })

  it.each(['매수하지 마', '매수 1주와 2주 주문', '시장가 지정가 매수'])(
    'rejects ambiguous terms %s',
    (query) => expect(orderHandoff(query)).toBeUndefined(),
  )
})
