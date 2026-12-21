import { afterEach, describe, expect, it, vi } from 'vitest'
import { createConversation } from '@/features/agent/stores/conversation'
import {
  getQuote,
  MarketApiError,
  type MarketQuote,
} from '@/features/stock/api/market.api'
vi.mock('@/features/stock/api/market.api', async (original) => ({
  ...(await original<typeof import('@/features/stock/api/market.api')>()),
  getQuote: vi.fn(),
}))
const quote: MarketQuote = {
  schemaVersion: 1,
  dataset: 'live-paper',
  symbol: '005930',
  price: '190900',
  currency: 'KRW',
  asOf: null,
  receivedAt: '2026-12-06T08:00:00Z',
  eventId: 'a'.repeat(64),
  source: 'kis-rest-price',
  status: 'unverified',
  coverage: 'unknown',
  sample: false,
  maxAgeSeconds: 30,
  policyVersion: 'provisional-v1',
  previousClose: null,
}
afterEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})
describe('agent financial query', () => {
  it('answers with the Spring snapshot, preserving unavailable execution time', async () => {
    vi.mocked(getQuote).mockResolvedValue(quote)
    const chat = createConversation()
    await chat.send('삼성전자 현재가 알려줘')
    expect(getQuote).toHaveBeenCalledWith('005930', expect.any(AbortSignal))
    expect(chat.messages.value[0]?.answer).toContain('190,900원')
    expect(chat.messages.value[0]?.answer).toContain('체결 기준 시각 미제공')
    expect(chat.messages.value[0]?.tools[0]?.sample).toBe(false)
    expect(chat.messages.value[0]?.tools[0]?.state).toBe('done')
  })
  it('aborts and ignores an already dispatched query after stop', async () => {
    let resolve!: (value: MarketQuote) => void
    vi.mocked(getQuote).mockImplementation(
      () =>
        new Promise((r) => {
          resolve = r
        }),
    )
    const chat = createConversation()
    const request = chat.send('삼성전자 현재가')
    chat.stop()
    expect(vi.mocked(getQuote).mock.calls[0]?.[1]?.aborted).toBe(true)
    resolve(quote)
    await request
    expect(chat.pending.value).toBe(false)
    expect(chat.messages.value[0]?.tools[0]?.state).toBe('stopped')
    expect(chat.messages.value[0]?.answer).not.toContain('190,900')
  })
  it('does not substitute a fixture when the quote is missing', async () => {
    vi.mocked(getQuote).mockRejectedValue(new MarketApiError('QUOTE_NOT_FOUND'))
    const chat = createConversation()
    await chat.send('삼성전자 현재가')
    expect(chat.messages.value[0]?.tools[0]?.state).toBe('unavailable')
    expect(chat.messages.value[0]?.answer).toContain(
      '아직 수신한 시세가 없어요',
    )
    expect(chat.messages.value[0]?.answer).not.toContain('72,300')
  })
  it('asks for one symbol instead of silently choosing among multiple symbols', async () => {
    const chat = createConversation()
    await chat.send('삼성전자와 SK하이닉스 현재가')
    expect(getQuote).not.toHaveBeenCalled()
    expect(chat.messages.value[0]?.answer).toContain('한 종목')
  })
  it('does not query prices or place orders when the trade tool is disconnected', async () => {
    const chat = createConversation()
    await chat.send('삼성전자 매수')
    expect(getQuote).not.toHaveBeenCalled()
    expect(chat.messages.value[0]?.tools[0]?.state).toBe('unavailable')
    expect(chat.messages.value[0]?.answer).toContain('주문을 실행하지 않았어요')
  })
})
