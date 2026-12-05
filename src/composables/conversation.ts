import { ref } from 'vue'
import { stocks } from '../domain/market'
import { formatWon } from '../domain/finance'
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
  let timer: ReturnType<typeof setTimeout> | undefined
  let generation = 0
  function stop() {
    generation++
    clearTimeout(timer)
    if (pending.value) {
      const message = messages.value.at(-1)
      if (message) {
        message.tools.forEach((tool) => {
          if (tool.state === 'running') tool.state = 'stopped'
        })
        message.answer = '요청을 중지했어요. 조회나 주문을 실행하지 않았어요.'
      }
    }
    pending.value = false
  }
  function send(input: string) {
    const question = input.trim().slice(0, 2000)
    if (!question || pending.value) return
    const current = ++generation
    const stock = stocks.find(
      (item) => question.includes(item.name) || question.includes(item.symbol),
    )
    const trade = /매수|매도|구매|주문/.test(question)
    const document = /뉴스|공시/.test(question)
    const message: Message = {
      id: current,
      question,
      answer: '',
      tools: [
        {
          title: trade
            ? '모의주문 초안 확인'
            : document
              ? '뉴스·공시 자료 확인'
              : '금융정보 확인 · 예시',
          state: 'running',
          detail: '미리보기 도구 흐름을 확인하고 있어요.',
          sample: true,
        },
      ],
    }
    messages.value.push(message)
    pending.value = true
    timer = setTimeout(() => {
      if (generation !== current) return
      const target = messages.value.find((item) => item.id === current)
      if (!target) return
      const tool = target.tools[0]
      if (!tool) return
      pending.value = false
      if (document) {
        tool.state = 'unavailable'
        tool.detail = '실제 뉴스·공시 서버가 연결되지 않았어요.'
        target.answer =
          '아직 확인한 실제 뉴스·공시가 없어요. 출처가 없는 요약을 만들지 않아요. 교육용 투자 이야기를 먼저 살펴볼 수 있어요.'
        target.link = { label: '투자 이야기 보기', to: '/news' }
      } else if (!stock) {
        tool.state = 'unavailable'
        tool.detail = '종목을 먼저 확인해주세요.'
        target.answer =
          '어떤 종목이 궁금한가요? 삼성전자처럼 종목 이름이나 코드를 입력해주세요. 현재는 예시 종목을 안내할 수 있어요.'
      } else if (trade) {
        tool.state = 'unavailable'
        tool.detail = '주문 실행 없음 · 서버 연결 필요'
        target.answer = `${stock.name} 모의주문은 종목과 수량을 확인한 뒤 직접 승인해야 해요. 지금은 예시 시세여서 체결하지 않아요. 주문 초안 화면에서 내용을 살펴볼 수 있어요.`
        target.link = {
          label: '주문 초안 살펴보기',
          to: `/order/${stock.symbol}?side=${/매도/.test(question) ? 'sell' : 'buy'}`,
        }
      } else {
        tool.state = 'done'
        tool.detail = `${stock.symbol} · ${formatWon(stock.price)} · 예시`
        target.answer = `${stock.name}의 예시 가격은 ${formatWon(stock.price)}이에요. 전일 대비 ${stock.direction === 'up' ? '상승' : '하락'} ${stock.changeRate.replace('-', '')}%로 표시했어요. 가격 기준은 12월 1일 10:30 KST예요. 실시간 조회나 AI 분석 결과는 아니에요.`
        target.link = {
          label: `${stock.name} 상세 보기`,
          to: `/stocks/${stock.symbol}`,
        }
      }
    }, 1100)
  }
  function reset() {
    stop()
    messages.value = []
  }
  return { messages, pending, send, stop, reset }
}
