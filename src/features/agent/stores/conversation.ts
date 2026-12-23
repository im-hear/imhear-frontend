import type { Citation } from '../api/news'
import type { AuthSession } from '@/features/auth/stores/session'
import { analyze } from '../api/analysis'
import { AppError } from '@/lib/http'
import type { MarketQuote } from '@/features/stock/api/market.api'
import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import { ref } from 'vue'
import { stocks } from '@/features/stock/utils/stockCatalog'
import { marketQuoteNarration } from '@/features/stock/utils/quote'
import { getQuote, MarketApiError } from '@/features/stock/api/market.api'
import type { askAgent } from '../api/questions'
import { cancelsOrderContext, orderHandoff } from '../utils/orderHandoff'
import { conversationHistory, type HistoryEntry } from '../utils/history'
import {
  documentLink,
  navigationLink,
  publicAccountLink,
  type ResultLink,
} from '../utils/navigation'
export type Tool = {
  title: string
  state:
    | 'running'
    | 'done'
    | 'answered'
    | 'unavailable'
    | 'stopped'
    | 'linked'
    | 'clarify'
  detail: string
  sample: boolean
}
export type Message = {
  symbol?: string
  evidence?: string
  citations?: Citation[]
  quote?: MarketQuote
  orderSide?: 'buy' | 'sell'
  id: number
  question: string
  answer: string
  tools: Tool[]
  link?: ResultLink
  disclosureLink?: ResultLink
  historyExcluded?: boolean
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

type Ask = (
  query: string,
  signal: AbortSignal,
  history?: HistoryEntry[],
  symbol?: string,
) => ReturnType<typeof askAgent>

export function createConversation(
  gateway: () => Ask | undefined = () => undefined,
  auth?: AuthSession,
) {
  const messages = ref<Message[]>([])
  const pending = ref(false)
  let controller: AbortController | undefined
  let generation = 0
  let orderContext:
    | {
        symbol: string
        at: number
        handoff: NonNullable<ReturnType<typeof orderHandoff>>
      }
    | undefined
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
  async function send(input: string, selected?: string) {
    const question = input.trim().slice(0, 2000)
    if (!question || pending.value) return
    const history = conversationHistory(messages.value)
    const current = ++generation
    const news = /뉴스|기사/.test(question)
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
    const spokenOrder = orderHandoff(question)
    const explicitTrade = !!spokenOrder || /매수|매도|구매|주문/.test(question)
    const compact = normalized.replace(/\s+/g, '')
    const fallback = messages.value.at(-1)?.symbol ?? selected
    const trend =
      /분석|거래량|추세|흐름|차트|고점|고가|저점|저가|수익률|변화|개월|(?:[0-9]+|한|두|세|네|지난|이번|저번|다음)달|분기|[0-9]+년|연간|올해|주간|[0-9]+[일주]|어제|작년|전망|예측/.test(
        compact,
      )
    if (!document && !explicitTrade) {
      for (const [alias, code] of Object.entries({
        삼전: '005930',
        삼성전자: '005930',
        네이버: '035420',
        하이닉스: '000660',
        현대자동차: '005380',
        엘지에너지솔루션: '373220',
        lg엔솔: '373220',
        lg에너지솔루션: '373220',
      })) {
        if (compact.includes(alias)) candidates.add(code)
      }
      if (
        /삼성전자우|카카오뱅크|카카오페이|카카오게임즈|현대차우/.test(compact)
      )
        candidates.clear()
      else if (
        !candidates.size &&
        fallback &&
        /^(?:최근|지난|지금|오늘)?(?:한달|1개월|3개월|1년|30일|고점|거래량|주가|현재가)(?:동안|간|주가|흐름|은|는|이|가|을|를|에|어때|어떻게|변화|있어|분석|종합|해|줘|알려|변했어|얼마야|대비|얼마나|낮아|[?.!])*$/u.test(
          compact,
        )
      )
        candidates.add(fallback)
    }
    const symbol = candidates.size === 1 ? [...candidates][0] : undefined
    if (
      cancelsOrderContext(question) ||
      (orderContext &&
        (current - orderContext.at > 4 ||
          (candidates.size > 0 &&
            (candidates.size !== 1 || symbol !== orderContext.symbol))))
    )
      orderContext = undefined
    const trade =
      explicitTrade ||
      !!(
        orderContext && orderHandoff(question, orderContext.handoff.conditions)
      )
    const name =
      stocks.find((item) => item.symbol === symbol)?.name ?? `종목 ${symbol}`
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
              : trend
                ? '시장 분석'
                : '금융정보 · 현재가 조회',
          state: 'running',
          detail: '요청 내용을 확인하고 있어요.',
          sample: false,
        },
      ],
    })
    const target = messages.value.at(-1)!
    const tool = target.tools[0]!
    const analyzeDocs =
      document &&
      /요약|분석|이슈|주가|시세|현재가|차트|등락|호재|악재|판단|살까|팔까|영향|핵심|정리|해석|어때/.test(
        compact,
      )
    const chartNavigation = /차트(?:화면)?(?:를|을)?(?:열|보여|이동)/.test(
      compact,
    )
    const orderConcept =
      /시장가|지정가|호가|패스키/.test(compact) &&
      /뭐|무엇|차이|뜻|의미|설명|왜/.test(compact)
    const ask =
      document || trade || !trend || chartNavigation || orderConcept
        ? gateway()
        : undefined
    const accountLink = !ask && publicAccountLink(question)
    if (accountLink) {
      target.answer = accountLink.answer ?? '계정 화면을 열 수 있어요.'
      target.link = accountLink
      tool.title = accountLink.title ?? '계정 화면 안내'
      tool.state = 'linked'
      tool.detail = accountLink.label
      return
    }
    if (analyzeDocs) {
      tool.title = '뉴스·공시 분석'
      if (!ask) {
        tool.state = 'unavailable'
        tool.detail = '로그인 필요'
        target.answer = '뉴스·공시 분석을 이용하려면 로그인해 주세요.'
        return
      }
      tool.detail = '근거 문서를 찾고 있어요.'
    }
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
        const implicit =
          /^(최근|오늘|지난|한달|일주일|1주|[0-9]+개월|[0-9]+일|1년|이종목|이회사|주가|와|과|및|·)*(뉴스|공시|기사)/.test(
            compact,
          )
        const result = analyzeDocs
          ? await ask(
              question,
              request.signal,
              history.length ? history : undefined,
              symbol ?? (implicit && !candidates.size ? selected : undefined),
            )
          : history.length
            ? await ask(question, request.signal, history)
            : await ask(question, request.signal)
        if (current !== generation) return
        target.symbol = result.symbol
        target.historyExcluded = result.historyExcluded
        target.answer = result.answer || '추가로 확인할 내용을 알려주세요.'
        tool.state = result.intent ? 'done' : 'clarify'
        tool.detail = 'Spring 에이전트 응답'
        if (result.citations) {
          target.citations = result.citations
          tool.state = result.citations.length ? 'done' : 'unavailable'
          tool.detail = result.citations.length
            ? '뉴스·공시 분석 완료'
            : '문서 근거 확인 필요'
          const documentSymbol = result.symbol ?? symbol
          if (documentSymbol) {
            target.link = {
              label: `${stocks.find((item) => item.symbol === documentSymbol)?.name ?? `종목 ${documentSymbol}`} ${news ? '뉴스' : '공시'} 보기`,
              to: `/news?symbol=${documentSymbol}&type=${news ? 'news' : 'disclosures'}`,
            }
            if (news && disclosures)
              target.disclosureLink = {
                label: `${stocks.find((item) => item.symbol === documentSymbol)?.name ?? `종목 ${documentSymbol}`} 공시 보기`,
                to: `/news?symbol=${documentSymbol}&type=disclosures`,
              }
          }
          return
        }
        if (result.intent === 'GUIDE') {
          target.symbol = undefined
          tool.title = '에이전트 안내'
          tool.state = result.answer.trim() ? 'answered' : 'clarify'
          tool.detail = ''
        } else if (result.intent === 'NAVIGATE') {
          target.link = navigationLink(result.destination, result.symbol)
          tool.title = target.link?.title ?? '화면 이동 안내'
          tool.state = target.link ? 'linked' : 'clarify'
          target.answer = target.link?.answer ?? '어느 화면을 열까요?'
        } else if (result.intent === 'NEWS') {
          const documentSymbol = result.symbol ?? symbol
          target.link = documentLink(
            !news && disclosures ? 'DISCLOSURES' : 'NEWS',
            documentSymbol,
          )
          if (news && disclosures)
            target.disclosureLink = documentLink('DISCLOSURES', documentSymbol)
          if (!result.answer)
            target.answer = target.link.answer ?? target.answer
          tool.state = 'linked'
        } else if (result.symbol && result.intent) {
          const previous =
            orderContext?.symbol === result.symbol
              ? orderContext.handoff.conditions
              : undefined
          const handoff =
            result.intent === 'ORDER_DRAFT' && orderHandoff(question, previous)
          if (handoff) {
            orderContext = { symbol: result.symbol, at: current, handoff }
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
        ...documentLink('DISCLOSURES', symbol),
        label: `${name} 공시 보기`,
        to: `/news?symbol=${symbol}&type=disclosures`,
      }
      target.link = news
        ? {
            ...documentLink('NEWS', symbol),
            label: `${name} 뉴스 보기`,
            to: `/news?symbol=${symbol}&type=news`,
          }
        : disclosureLink
      if (news && disclosures) target.disclosureLink = disclosureLink
      return
    }
    target.link = { label: `${name} 상세 보기`, to: `/stocks/${symbol}` }
    if (trade) {
      target.orderSide =
        spokenOrder?.side ?? (/매도/.test(question) ? 'sell' : 'buy')
      tool.state = 'unavailable'
      tool.detail = '주문 실행 없음 · 패스키 승인 필요'
      target.answer = `${name} 주문을 실행하지 않았어요. 초안 화면에서 모의계좌의 주문 가능 금액과 수량을 직접 확인해 주세요.`
      target.link = {
        label: '주문 초안 살펴보기',
        to: `/order/${symbol}?side=${target.orderSide}`,
      }
      return
    }
    if (trend && question.length > 500) {
      tool.state = 'clarify'
      target.answer = '질문을 500자 이내로 줄여 주세요.'
      return
    }
    pending.value = true
    controller = new AbortController()
    const request = controller
    const signal = request.signal
    const deadline = setTimeout(() => request.abort(), trend ? 35000 : 10000)
    tool.detail = `${symbol} · Spring 현재가 API 조회 중`
    try {
      if (trend) {
        tool.detail = name + ' 시세와 차트를 분석하고 있어요.'
        if (!auth) throw new AppError('AUTHENTICATION_REQUIRED', 401)
        const reply = await analyze(auth, symbol, question, signal)
        if (current !== generation) return
        tool.state =
          reply.status === 'CLARIFY'
            ? 'clarify'
            : reply.status === 'INSUFFICIENT_EVIDENCE'
              ? 'unavailable'
              : 'done'
        tool.detail = {
          SUCCESS: '시장 분석 완료',
          PARTIAL: '일부 데이터만 분석',
          CLARIFY: '질문 확인 필요',
          INSUFFICIENT_EVIDENCE: '분석 근거 부족',
        }[reply.status]
        if ('evidence' in reply) target.evidence = reply.evidence
        target.answer =
          name +
          '. ' +
          (reply.status === 'PARTIAL' ? '일부 데이터만 분석했어요. ' : '') +
          reply.answer
        return
      }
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
      if (trend) {
        tool.detail = '시장 분석 실패'
        target.answer =
          cause instanceof AppError && cause.status === 401
            ? '시장 분석을 이용하려면 로그인해 주세요.'
            : signal.aborted ||
                (cause instanceof AppError &&
                  (cause.status === 504 || cause.code === 'REQUEST_TIMEOUT'))
              ? '시장 분석 시간이 초과됐어요. 다시 질문해 주세요.'
              : '시장 분석 결과를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.'
        return
      }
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
    orderContext = undefined
  }
  return { messages, pending, send, stop, reset }
}
