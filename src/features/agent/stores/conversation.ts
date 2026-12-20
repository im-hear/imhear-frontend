import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import { ref } from 'vue'
import { stocks } from '@/features/stock/utils/stockCatalog'
import { marketQuoteNarration } from '@/features/stock/utils/quote'
import { getQuote, MarketApiError } from '@/features/stock/api/market.api'
export type Tool = {
  title: string
  state: 'running' | 'done' | 'unavailable' | 'stopped'
  detail: string
  sample: boolean
}
export type Message = {
  id: number
  question: string
  answer: string
  tools: Tool[]
  link?: { label: string; to: string }
}

export function createConversation() {
  const messages = ref<Message[]>([])
  const pending = ref(false)
  let controller: AbortController | undefined
  let generation = 0
  function stop() {
    generation++
    controller?.abort()
    if (pending.value) {
      const message = messages.value.at(-1)
      if (message) {
        message.tools.forEach((tool) => {
          if (tool.state === 'running') tool.state = 'stopped'
        })
        message.answer =
          '요청을 중지했어요. 이후 조회 결과는 반영하지 않아요. 주문을 실행하지 않았어요.'
      }
    }
    pending.value = false
  }
  async function send(input: string) {
    const question = input.trim().slice(0, 2000)
    if (!question || pending.value) return
    const current = ++generation
    const candidates = new Set(
      [
        ...stocks
          .filter((item) =>
            question.toLowerCase().includes(item.name.toLowerCase()),
          )
          .map((item) => item.symbol),
        ...question.matchAll(/(?<!\d)\d{6}(?!\d)/g),
      ].map((item) => (typeof item === 'string' ? item : item[0])),
    )
    const symbol = candidates.size === 1 ? [...candidates][0] : undefined
    const name =
      stocks.find((item) => item.symbol === symbol)?.name ?? `종목 ${symbol}`
    const trade = /매수|매도|구매|주문/.test(question)
    const document = /뉴스|공시/.test(question)
    messages.value.push({
      id: current,
      question,
      answer: '',
      tools: [
        {
          title: trade
            ? '모의주문 초안 확인'
            : document
              ? '뉴스·공시 자료 확인'
              : '금융정보 · 현재가 조회',
          state: 'running',
          detail: '요청 내용을 확인하고 있어요.',
          sample: false,
        },
      ],
    })
    const target = messages.value.at(-1)!
    const tool = target.tools[0]!
    if (document) {
      tool.state = 'unavailable'
      tool.detail = '뉴스·공시 서버 연결 필요'
      target.answer =
        '아직 확인한 실제 뉴스·공시가 없어요. 출처가 없는 요약을 만들지 않아요. 교육용 투자 이야기를 먼저 살펴볼 수 있어요.'
      target.link = { label: '투자 이야기 보기', to: '/news' }
      return
    }
    if (!symbol) {
      tool.state = 'unavailable'
      tool.detail = '조회할 종목 확인 필요'
      target.answer =
        candidates.size > 1
          ? '한 번에 한 종목의 이름이나 6자리 코드를 입력해주세요.'
          : '어떤 종목이 궁금한가요? 삼성전자처럼 종목 이름이나 6자리 코드를 입력해주세요.'
      return
    }
    target.link = { label: `${name} 상세 보기`, to: `/stocks/${symbol}` }
    if (trade) {
      tool.state = 'unavailable'
      tool.detail = '주문 실행 없음 · 서버 연결 필요'
      target.answer = `${name} 주문 서버는 연결되지 않았어요. 주문을 실행하지 않았어요. 초안 화면에서 종목과 수량을 살펴볼 수 있지만, 계좌 권한과 직접 승인 없이 체결할 수 없어요.`
      target.link = {
        label: '주문 초안 살펴보기',
        to: `/order/${symbol}?side=${/매도/.test(question) ? 'sell' : 'buy'}`,
      }
      return
    }
    pending.value = true
    controller = new AbortController()
    const request = controller
    const signal = request.signal
    const deadline = setTimeout(() => request.abort(), 10000)
    tool.detail = `${symbol} · Spring 현재가 API 조회 중`
    try {
      const quote = await getQuote(symbol, signal)
      if (current !== generation) return
      tool.state = 'done'
      tool.sample = quote.sample
      tool.detail = `${symbol} · ${`${providerName(quote.source)} ${isRestQuote(quote) ? 'REST' : '체결'}`} · ${quote.dataset}`
      target.answer = `${marketQuoteNarration(quote, name)} AI 투자 판단이 아닌 시세 조회 결과예요.`
    } catch (cause) {
      if (current !== generation) return
      tool.state = 'unavailable'
      tool.detail = '시세 조회 실패 · 예시 가격으로 대체하지 않음'
      target.answer =
        cause instanceof MarketApiError && cause.code === 'QUOTE_NOT_FOUND'
          ? `${name}. 아직 수신한 시세가 없어요. 종목 상세에서 다시 확인해주세요.`
          : signal.aborted
            ? '시세 조회 시간이 초과됐어요. 잠시 후 다시 질문해주세요.'
            : '시세를 불러오지 못했어요. 잠시 후 다시 질문해주세요.'
    } finally {
      clearTimeout(deadline)
      if (current === generation) pending.value = false
    }
  }
  function reset() {
    stop()
    messages.value = []
  }
  return { messages, pending, send, stop, reset }
}
