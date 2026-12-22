import type { MarketQuote } from '@/features/stock/api/market.api'
import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import { ref } from 'vue'
import { stocks } from '@/features/stock/utils/stockCatalog'
import { marketQuoteNarration } from '@/features/stock/utils/quote'
import { getQuote, MarketApiError } from '@/features/stock/api/market.api'
import type { askAgent } from '../api/questions'
import { orderHandoff } from '../utils/orderHandoff'
export type Tool = {
  title: string
  state: 'running' | 'done' | 'unavailable' | 'stopped' | 'linked' | 'clarify'
  detail: string
  sample: boolean
}
export type Message = {
  symbol?: string
  quote?: MarketQuote
  orderSide?: 'buy' | 'sell'
  id: number
  question: string
  answer: string
  tools: Tool[]
  link?: { label: string; to: string }
  disclosureLink?: { label: string; to: string }
}

// 카카오뱅크·삼성전자우처럼 다른 종목명의 일부인 경우는 제외한다.
function mentionsCompany(question: string, name: string) {
  const index = question.indexOf(name)
  if (index < 0 || /[가-힣a-z]$/.test(question.slice(0, index))) return false
  const rest = question.slice(index + name.length)
  return /^(?:의|과|와|이랑|랑|에|은|는|을|를)?(?:뉴스|공시|관련|[^가-힣a-z]|$)/.test(
    rest,
  )
}

type Ask = (query: string, signal: AbortSignal) => ReturnType<typeof askAgent>

export function createConversation(
  gateway: () => Ask | undefined = () => undefined,
) {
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
    const news = question.includes('뉴스')
    const disclosures = question.includes('공시')
    const document = news || disclosures
    const normalized = question.toLowerCase()
    const candidates = new Set(
      [
        ...stocks
          .filter((item) =>
            document
              ? mentionsCompany(normalized, item.name.toLowerCase())
              : normalized.includes(item.name.toLowerCase()),
          )
          .map((item) => item.symbol),
        ...question.matchAll(/(?<!\d)\d{6}(?!\d)/g),
      ].map((item) => (typeof item === 'string' ? item : item[0])),
    )
    const symbol = candidates.size === 1 ? [...candidates][0] : undefined
    const name =
      stocks.find((item) => item.symbol === symbol)?.name ?? `종목 ${symbol}`
    const trade = /매수|매도|구매|주문/.test(question)
    messages.value.push({
      id: current,
      symbol,
      question,
      answer: '',
      tools: [
        {
          title: document
            ? '뉴스·공시 안내'
            : trade
              ? '모의주문 초안 확인'
              : '금융정보 · 현재가 조회',
          state: 'running',
          detail: '요청 내용을 확인하고 있어요.',
          sample: false,
        },
      ],
    })
    const target = messages.value.at(-1)!
    const tool = target.tools[0]!
    const ask = !document ? gateway() : undefined
    if (ask) {
      if (question.length > 500) {
        tool.state = 'clarify'
        tool.detail = '질문 길이 확인'
        target.answer = '질문을 500자 이내로 줄여 주세요.'
        return
      }
      pending.value = true
      const request = new AbortController()
      controller = request
      try {
        const result = await ask(question, request.signal)
        if (current !== generation) return
        target.symbol = result.symbol
        target.answer = result.answer || '추가로 확인할 내용을 알려주세요.'
        tool.state = result.intent ? 'done' : 'clarify'
        tool.detail = 'Spring 에이전트 응답'
        if (result.symbol && result.intent) {
          const handoff =
            result.intent === 'ORDER_DRAFT' && orderHandoff(question)
          if (handoff) {
            target.orderSide = handoff.side
            target.link = {
              label: '모의주문 조건 확인',
              to: `/order/${result.symbol}?${handoff.params}`,
            }
          } else {
            target.link = {
              label: '종목 상세 보기',
              to: `/stocks/${result.symbol}`,
            }
          }
        }
      } catch {
        if (current !== generation) return
        tool.state = 'unavailable'
        tool.detail = '분석 요청 실패'
        target.answer =
          '에이전트 응답을 불러오지 못했어요. 잠시 후 다시 질문해 주세요.'
      } finally {
        if (current === generation) pending.value = false
      }
      return
    }
    if (!symbol) {
      tool.state = document ? 'clarify' : 'unavailable'
      tool.detail = '조회할 종목 확인 필요'
      target.answer =
        candidates.size > 1
          ? '한 번에 한 종목의 이름이나 6자리 코드를 입력해주세요.'
          : '어떤 종목이 궁금한가요? 삼성전자처럼 종목 이름이나 6자리 코드를 입력해주세요.'
      return
    }
    if (document) {
      const kind = news && disclosures ? '뉴스와 공시' : news ? '뉴스' : '공시'
      tool.state = 'linked'
      tool.detail = `${name} · ${symbol}`
      target.answer = `${name}의 ${kind} 목록에서 원문과 출처를 확인해 보세요.`
      const disclosureLink = {
        label: `${name} 공시 보기`,
        to: `/news?symbol=${symbol}&type=disclosures`,
      }
      target.link = news
        ? { label: `${name} 뉴스 보기`, to: `/news?symbol=${symbol}&type=news` }
        : disclosureLink
      if (news && disclosures) target.disclosureLink = disclosureLink
      return
    }
    target.link = { label: `${name} 상세 보기`, to: `/stocks/${symbol}` }
    if (trade) {
      target.orderSide = /매도/.test(question) ? 'sell' : 'buy'
      tool.state = 'unavailable'
      tool.detail = '주문 실행 없음 · 패스키 승인 필요'
      target.answer = `${name} 주문을 실행하지 않았어요. 초안 화면에서 모의계좌의 주문 가능 금액과 수량을 직접 확인해 주세요.`
      target.link = {
        label: '주문 초안 살펴보기',
        to: `/order/${symbol}?side=${target.orderSide}`,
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
      target.quote = quote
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
