import { afterEach, describe, expect, it, vi } from 'vitest'
import { createConversation } from '@/features/agent/stores/conversation'
import { createApp, defineComponent, h } from 'vue'
import AgentResult from '@/features/agent/components/AgentResult.vue'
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

it('links account recovery without a signed-in gateway session', async () => {
  const conversation = createConversation()
  await conversation.send('비밀번호를 잊었어요')
  expect(conversation.messages.value.at(-1)?.link).toMatchObject({
    label: '비밀번호 찾기',
    to: '/recover',
  })
  expect(getQuote).not.toHaveBeenCalled()
})
describe('agent financial query', () => {
  it('sends only bounded previous turns and drops history after resetting chat', async () => {
    const ask = vi.fn(async () => ({
      intent: 'GUIDE',
      symbol: undefined,
      answer: '설명'.repeat(300),
    }))
    const chat = createConversation(() => ask)
    for (let index = 1; index <= 6; index++) await chat.send(`질문 ${index}`)
    expect(ask.mock.calls[0]).toHaveLength(2)
    const call = ask.mock.calls.at(-1) as unknown as [
      string,
      AbortSignal,
      { role: string; content: string }[],
    ]
    expect(call[2]).toHaveLength(8)
    expect(call[2][0]).toEqual({ role: 'user', content: '질문 2' })
    expect(call[2][7]?.content).toHaveLength(500)
    chat.reset()
    await chat.send('새 질문')
    expect(ask.mock.calls.at(-1)).toHaveLength(2)
  })

  it('carries only explicit contextual order terms across a concept question', async () => {
    const ask = vi
      .fn()
      .mockResolvedValueOnce({
        intent: 'ORDER_DRAFT',
        symbol: '005930',
        answer: '수량은 몇 주인가요?',
      })
      .mockResolvedValueOnce({
        intent: 'ORDER_DRAFT',
        symbol: '005930',
        answer: '가격 유형을 선택해 주세요.',
      })
      .mockResolvedValueOnce({
        intent: 'GUIDE',
        answer: '현재 형성된 가격과 지정한 가격의 차이예요.',
      })
      .mockResolvedValueOnce({
        intent: 'ORDER_DRAFT',
        symbol: '005930',
        answer: '조건을 확인해 주세요.',
      })
      .mockResolvedValueOnce({
        intent: 'ORDER_DRAFT',
        symbol: '005930',
        answer: '수량을 바꿨어요.',
      })
      .mockResolvedValueOnce({ intent: 'GUIDE', answer: '알겠습니다.' })
      .mockResolvedValueOnce({
        intent: 'ORDER_DRAFT',
        symbol: '005930',
        answer: '확인이 필요해요.',
      })
    const chat = createConversation(() => ask)
    for (const question of [
      '삼성전자 모의 매수하고 싶어',
      '두 주',
      '시장가랑 지정가는 뭐가 달라?',
      '그럼 시장가로',
      '3주로 바꿔줘',
      '주문은 취소할래',
      '그럼 5주로',
    ])
      await chat.send(question)
    const links = chat.messages.value.map(({ link }) => link?.to)
    expect(links[1]).toBe('/order/005930?side=buy&handoff=1&quantity=2')
    expect(links[2]).toBeUndefined()
    expect(links[3]).toBe(
      '/order/005930?side=buy&handoff=1&quantity=2&orderType=MARKET',
    )
    expect(links[4]).toBe(
      '/order/005930?side=buy&handoff=1&quantity=3&orderType=MARKET',
    )
    expect(links[6] ?? '').not.toContain('/order/')
  })

  it('routes comparison wording through the question gateway instead of detecting a month', async () => {
    const ask = vi.fn(async () => ({
      symbol: undefined,
      intent: 'GUIDE',
      answer: '배당은 분배금이고 지분은 기업 소유 비율이에요.',
    }))
    const chat = createConversation(() => ask)
    await chat.send('배당과 지분은 어떻게 달라?')
    expect(ask).toHaveBeenCalledWith(
      '배당과 지분은 어떻게 달라?',
      expect.any(AbortSignal),
    )
    expect(chat.messages.value[0]?.tools[0]?.state).toBe('answered')
  })

  it('renders a GUIDE reply as a normal 3D agent answer without a status badge or order action', async () => {
    const ask = vi.fn(async () => ({
      intent: 'GUIDE',
      symbol: undefined,
      answer: '패스키는 등록한 기기의 화면 잠금으로 본인 여부를 확인해요.',
    }))
    const chat = createConversation(() => ask)
    await chat.send('패스키가 뭐야?')
    const message = chat.messages.value[0]!
    expect(message.tools[0]?.state).toBe('answered')
    expect(message.link).toBeUndefined()
    expect(message.orderSide).toBeUndefined()
    const host = document.createElement('div')
    const app = createApp(() => h(AgentResult, { message }))
    app.mount(host)
    try {
      expect(host.querySelector('.three-d--agent')).not.toBeNull()
      expect(host.querySelector('.tool-status')).toBeNull()
      expect(host.querySelector('.answer-text')?.textContent).toContain(
        '패스키',
      )
    } finally {
      app.unmount()
    }
  })

  it('keeps an unclassified request as a question that needs clarification', async () => {
    const chat = createConversation(() => async () => ({
      intent: undefined,
      symbol: undefined,
      answer: '어느 기능을 찾으세요?',
    }))
    await chat.send('알려줘')
    expect(chat.messages.value[0]?.tools[0]?.state).toBe('clarify')
    expect(chat.messages.value[0]?.answer).toBe('어느 기능을 찾으세요?')
  })

  it.each([
    ['삼성전자 뉴스 살펴보기', '005930', 'news'],
    ['카카오의 공시 알려줘', '035720', 'disclosures'],
    ['naver 뉴스', '035420', 'news'],
    ['001234 공시', '001234', 'disclosures'],
    ['삼성전자 005930 뉴스', '005930', 'news'],
  ])(
    'links %s to the requested document feed',
    async (question, symbol, type) => {
      const chat = createConversation()
      await chat.send(question)
      const message = chat.messages.value[0]!
      expect(message.link?.to).toBe(`/news?symbol=${symbol}&type=${type}`)
      expect(message.tools[0]?.state).toBe('linked')
      expect(getQuote).not.toHaveBeenCalled()
    },
  )
  it('offers both feeds without starting an order for combined requests', async () => {
    const chat = createConversation()
    await chat.send('삼성전자 매수 관련 뉴스와 공시')
    const message = chat.messages.value[0]!
    expect(message.link?.to).toBe('/news?symbol=005930&type=news')
    expect(message.disclosureLink?.to).toBe(
      '/news?symbol=005930&type=disclosures',
    )
    expect(getQuote).not.toHaveBeenCalled()
  })
  it('keeps both news and disclosure links for a combined evidence answer', async () => {
    const ask = vi.fn(async () => ({
      symbol: '086280',
      intent: 'NEWS',
      answer: '관련 뉴스와 공시 근거를 확인했어요.',
      citations: [
        {
          label: '전자공시 DART · 2026-12-22',
          url: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261222000001',
        },
      ],
    }))
    const chat = createConversation(() => ask)
    await chat.send('086280 뉴스와 공시 알려줘')
    const message = chat.messages.value[0]!
    expect(ask).toHaveBeenCalledWith(
      '086280 뉴스와 공시 알려줘',
      expect.any(AbortSignal),
    )
    expect(message.link?.to).toBe('/news?symbol=086280&type=news')
    expect(message.disclosureLink?.to).toBe(
      '/news?symbol=086280&type=disclosures',
    )
  })
  it.each([
    '뉴스 살펴보기',
    '삼성전자와 SK하이닉스 공시',
    '삼성전자 000660 뉴스',
    '카카오뱅크 뉴스',
    '삼성전자우 공시',
  ])('asks for a single symbol for %s', async (question) => {
    const chat = createConversation()
    await chat.send(question)
    const message = chat.messages.value[0]!
    expect(message.link).toBeUndefined()
    expect(message.tools[0]?.state).toBe('clarify')
    expect(message.answer).toContain('6자리')
    expect(getQuote).not.toHaveBeenCalled()
  })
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
  it('routes authenticated questions to Spring and opens a draft form without submitting', async () => {
    const ask = vi.fn(async () => ({
      symbol: '005930',
      intent: 'ORDER_DRAFT',
      answer: '주문 조건을 확인해 주세요.',
    }))
    const chat = createConversation(() => ask)
    await chat.send('삼성전자 매수 초안')
    expect(ask).toHaveBeenCalledWith(
      '삼성전자 매수 초안',
      expect.any(AbortSignal),
    )
    expect(chat.messages.value[0]?.link?.to).toBe(
      '/order/005930?side=buy&handoff=1',
    )
    expect(getQuote).not.toHaveBeenCalled()
  })
  it('routes a spoken share quantity as an order rather than a time interval', async () => {
    const ask = vi.fn(async () => ({
      symbol: '005930',
      intent: 'ORDER_DRAFT',
      answer: '주문 조건을 확인해 주세요.',
    }))
    const chat = createConversation(() => ask)
    const question = '삼전 모의로 2주 담고 싶어'
    await chat.send(question)
    expect(ask).toHaveBeenCalledWith(question, expect.any(AbortSignal))
    expect(chat.messages.value[0]?.link?.to).toBe(
      '/order/005930?side=buy&handoff=1&quantity=2',
    )
  })
  it.each([
    ['홈 열어줘', 'HOME', undefined, '/home'],
    ['종목 검색', 'SEARCH', undefined, '/search'],
    ['관심종목 보기', 'WATCHLIST', undefined, '/watchlist'],
    ['내 자산', 'ASSETS', undefined, '/assets'],
    ['주문 내역 보기', 'ORDERS', undefined, '/orders'],
    ['뉴스 보기', 'NEWS', undefined, '/news?type=news'],
    ['내 프로필', 'PROFILE', undefined, '/profile'],
    ['설정', 'SETTINGS', undefined, '/settings'],
    ['계정 보안', 'SECURITY', undefined, '/security'],
    ['로그인 화면', 'LOGIN', undefined, '/login'],
    ['회원가입 화면', 'SIGNUP', undefined, '/signup'],
    ['비밀번호 찾기', 'RECOVER', undefined, '/recover'],
    [
      '내 관심종목 알림 화면 열어줘',
      'NOTIFICATIONS',
      undefined,
      '/notifications',
    ],
    ['삼성전자 차트 보여줘', 'STOCK', '005930', '/stocks/005930'],
    ['공시 화면 열어줘', 'DISCLOSURES', undefined, '/news?type=disclosures'],
    ['페이지 열어줘', 'https://example.test', undefined, undefined],
    ['페이지 열어줘', '__proto__', undefined, undefined],
    ['종목 상세 열어줘', 'STOCK', undefined, undefined],
  ])(
    'maps the gateway action for %s only to a known route',
    async (query, destination, symbol, to) => {
      const ask = vi.fn(async () => ({
        symbol,
        intent: 'NAVIGATE',
        destination,
        answer: '',
      }))
      const chat = createConversation(() => ask)
      await chat.send(query)
      expect(ask).toHaveBeenCalledWith(query, expect.any(AbortSignal))
      expect(chat.messages.value[0]?.link?.to).toBe(to)
      expect(getQuote).not.toHaveBeenCalled()
    },
  )
  it('lets authenticated document questions reach Spring and links both company feeds for NEWS', async () => {
    const ask = vi.fn(async () => ({
      symbol: '005930',
      intent: 'NEWS',
      answer: '최근 공시를 확인해 주세요.',
    }))
    const chat = createConversation(() => ask)
    await chat.send('삼성전자 뉴스와 공시 알려줘')
    expect(ask).toHaveBeenCalledTimes(1)
    expect(chat.messages.value[0]?.link?.to).toBe(
      '/news?type=news&symbol=005930',
    )
    expect(chat.messages.value[0]?.disclosureLink?.to).toBe(
      '/news?type=disclosures&symbol=005930',
    )
    expect(getQuote).not.toHaveBeenCalled()
  })

  it('uses settings-specific content for a navigation result without a symbol', async () => {
    const ask = vi.fn(async () => ({
      symbol: undefined,
      intent: 'NAVIGATE',
      destination: 'SETTINGS',
      answer: '기본 안내',
    }))
    const chat = createConversation(() => ask)
    await chat.send('글자 크게 보고 싶어')
    const message = chat.messages.value[0]
    expect(message?.tools[0]).toMatchObject({
      title: '설정',
      state: 'linked',
    })
    expect(message?.answer).toContain('글자 크기')
    expect(message?.link).toMatchObject({
      title: '설정',
      label: '설정 열기',
      icon: { name: 'Settings' },
      to: '/settings',
    })
    expect(message?.symbol).toBeUndefined()
    const host = document.createElement('div')
    const app = createApp(() => h(AgentResult, { message: message! }))
    app.component(
      'RouterLink',
      defineComponent({
        props: { to: { type: String, required: true } },
        setup:
          (props, { slots }) =>
          () =>
            h('a', { href: props.to }, slots.default?.()),
      }),
    )
    app.mount(host)
    try {
      expect(host.querySelector('.identity')?.textContent).toContain('설정')
      expect(host.textContent).not.toContain('종목을 확인해 주세요')
      expect(
        host.querySelector('a[href="/settings"] .settings-icon'),
      ).not.toBeNull()
      expect(host.querySelector('.answer-text')?.textContent).toContain(
        '글자 크기',
      )
    } finally {
      app.unmount()
    }
  })
})
