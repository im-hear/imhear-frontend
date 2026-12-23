import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createConversation } from '@/features/agent/stores/conversation'
import { parseAnalysis } from '@/features/agent/api/analysis'
import { createAuthSession } from '@/features/auth/stores/session'
import { request, AppError } from '@/lib/http'

vi.mock('@/lib/http', async (original) => ({
  ...(await original<typeof import('@/lib/http')>()),
  request: vi.fn(),
}))
const response = {
  symbol: '005930',
  answer: '기간 종가 기준 2% 상승입니다.',
  status: 'SUCCESS',
  horizon: 'recent',
  sourceRef: 'live-paper:005930:DAY:2026-11-10:2026-12-09',
  asOf: '2026-12-09T12:00:00Z',
}
function setup(ask = vi.fn()) {
  const auth = createAuthSession()
  vi.spyOn(auth, 'restore').mockResolvedValue()
  vi.spyOn(auth, 'writePrivate').mockImplementation((callback) =>
    callback('test', 'csrf', () => {}),
  )
  return createConversation(() => ask, auth)
}
beforeEach(() => vi.resetAllMocks())
describe('시장 분석 대화', () => {
  it.each([
    '최근 한 달 동안 주가 흐름은 어때?',
    '삼성전자 3개월 분석',
    '삼성전자 거래량에 변화가 있어?',
    '삼전 1년 추세',
    '삼성전자 고점 대비 얼마야?',
  ])('%s', async (query) => {
    vi.mocked(request).mockResolvedValue(response)
    const ask = vi.fn()
    const chat = setup(ask)
    await chat.send(query, '005930')
    expect(ask).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith(
      '/api/v1/agent/market/analysis',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ symbol: '005930', query }),
        headers: expect.objectContaining({
          'X-CSRF-TOKEN': 'csrf',
          Authorization: 'Bearer test',
        }),
      }),
    )
    expect(chat.messages.value[0]?.answer).toContain(response.answer)
    expect(chat.messages.value[0]?.evidence).toContain('일봉')
  })
  it('uses the six-digit symbol from a follow-up even when it is not in the UI fixture catalog', async () => {
    vi.mocked(request).mockResolvedValue({
      ...response,
      symbol: '086280',
      sourceRef: 'live-paper:086280:DAY:2026-11-10:2026-12-09',
    })
    const chat = setup()
    await chat.send('086280 최근 한 달 흐름 알려줘')
    expect(request).toHaveBeenCalledWith(
      '/api/v1/agent/market/analysis',
      expect.objectContaining({
        body: JSON.stringify({
          symbol: '086280',
          query: '086280 최근 한 달 흐름 알려줘',
        }),
      }),
    )
    expect(chat.messages.value[0]?.answer).toContain(response.answer)
  })
  it('rejects mismatched and ungrounded answers', () => {
    for (const changes of [
      { symbol: '000660' },
      { sourceRef: null },
      { horizon: 'year' },
      { asOf: 'bad' },
      { status: 'UNKNOWN' },
    ]) {
      expect(() =>
        parseAnalysis({ ...response, ...changes }, '005930'),
      ).toThrow()
    }
  })
  it('distinguishes partial, insufficient and clarification', async () => {
    const chat = setup()
    for (const status of ['PARTIAL', 'INSUFFICIENT_EVIDENCE', 'CLARIFY']) {
      vi.mocked(request).mockResolvedValue(
        status === 'PARTIAL'
          ? { ...response, status }
          : {
              symbol: '005930',
              status,
              answer: '정보 부족',
              horizon: status === 'CLARIFY' ? null : 'recent',
            },
      )
      await chat.send('삼전 한달 분석')
      expect(chat.messages.value.at(-1)?.answer).toContain(
        status === 'PARTIAL' ? '일부' : '정보 부족',
      )
    }
  })
  it('never substitutes a quote on login or timeout failures', async () => {
    const chat = setup()
    for (const status of [401, 504]) {
      vi.mocked(request).mockRejectedValue(new AppError('ERROR', status))
      await chat.send('삼전 한달 분석')
      expect(chat.messages.value.at(-1)?.answer).toContain(
        status === 401 ? '로그인' : '초과',
      )
    }
  })
  it('ignores a late analysis after stop', async () => {
    const chat = setup()
    vi.mocked(request).mockResolvedValue(response)
    const sent = chat.send('삼전 3개월 분석')
    chat.stop()
    await sent
    expect(chat.messages.value[0]?.answer).toContain('중지')
  })
})
it('후속 질문에 직전 종목을 유지하고 다른 회사를 임의로 대체하지 않는다', async () => {
  vi.resetAllMocks()
  vi.mocked(request).mockResolvedValue({
    symbol: '035420',
    status: 'CLARIFY',
    answer: '기간 확인',
  })
  const chat = setup()
  await chat.send('네이버 3개월 분석', '005930')
  await chat.send('최근 한 달 동안 주가 흐름은 어때?', '005930')
  expect(request).toHaveBeenLastCalledWith(
    '/api/v1/agent/market/analysis',
    expect.objectContaining({
      body: JSON.stringify({
        symbol: '035420',
        query: '최근 한 달 동안 주가 흐름은 어때?',
      }),
    }),
  )
  await chat.send('최근 한 달 동안 카카오뱅크 흐름은 어때?', '005930')
  expect(request).toHaveBeenCalledTimes(2)
})
