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

  it('preserves an explicit natural-language buy alias and spoken quantity', () => {
    const order = orderHandoff('삼전 모의로 두 주 담고 싶어')
    expect(order?.side).toBe('buy')
    expect(order?.params.get('quantity')).toBe('2')
    expect(order?.params.get('orderType')).toBeNull()
    expect(order?.params.get('limitPrice')).toBeNull()
    expect(orderHandoff('삼성전자 매수 화면 좀 열어 줄래')?.side).toBe('buy')
    expect(orderHandoff('삼성전자 세 주 팔고 싶어요')?.side).toBe('sell')
  })

  it('never fills a quantity from ambiguous or approximate speech', () => {
    expect(orderHandoff('삼성전자 한 주 또는 두 주 매수')).toBeUndefined()
    expect(
      orderHandoff('삼성전자 두 주 정도 매수')?.params.get('quantity'),
    ).toBeNull()
    expect(
      orderHandoff('삼성전자 백두 주 매수')?.params.get('quantity'),
    ).toBeNull()
    expect(
      orderHandoff('삼성전자 두 주 담고 싶고 세 주 팔고 싶어'),
    ).toBeUndefined()
  })

  it.each([
    ['삼성전자 모의 매수', null],
    ['삼성전자 2주 모의 매수', '2'],
  ])('leaves missing terms for manual entry in %s', (query, quantity) => {
    const order = orderHandoff(query)
    expect(order?.side).toBe('buy')
    expect(order?.params.get('quantity')).toBe(quantity)
    expect(order?.params.get('orderType')).toBeNull()
    expect(order?.params.get('limitPrice')).toBeNull()
  })

  it('does not mistake a fragment of a compound amount for the limit price', () => {
    expect(orderHandoff('삼성전자 2주 지정가 7만 5000원 매수')).toBeUndefined()
  })

  it.each(['매수하지 마', '매수 1주와 2주 주문', '시장가 지정가 매수'])(
    'rejects ambiguous terms %s',
    (query) => expect(orderHandoff(query)).toBeUndefined(),
  )
})
