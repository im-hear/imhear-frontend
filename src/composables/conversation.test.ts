import { afterEach, describe, expect, it, vi } from 'vitest'
import { createConversation } from './conversation'
describe('agent preview cancellation', () => {
  afterEach(() => vi.useRealTimers())
  it('does not publish a late answer after stopping a tool', async () => {
    vi.useFakeTimers()
    const chat = createConversation()
    chat.send('삼성전자 현재가 알려줘')
    expect(chat.pending.value).toBe(true)
    chat.stop()
    await vi.runAllTimersAsync()
    expect(chat.pending.value).toBe(false)
    expect(chat.messages.value[0]?.tools[0]?.state).toBe('stopped')
    expect(chat.messages.value[0]?.answer).toBe(
      '요청을 중지했어요. 조회나 주문을 실행하지 않았어요.',
    )
  })
  it('marks every price tool result as sample and keeps the original asOf', async () => {
    vi.useFakeTimers()
    const chat = createConversation()
    chat.send('삼성전자 현재가 알려줘')
    await vi.runAllTimersAsync()
    expect(chat.messages.value[0]?.tools[0]?.sample).toBe(true)
    expect(chat.messages.value[0]?.answer).toContain('12월 1일 10:30 KST')
  })
})
