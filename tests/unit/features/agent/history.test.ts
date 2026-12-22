import { expect, it } from 'vitest'
import type { Message } from '@/features/agent/stores/conversation'
import { conversationHistory } from '@/features/agent/utils/history'

const thread = (
  question: string,
  answer: string,
  state: Message['tools'][number]['state'] = 'answered',
): Message => ({
  id: 1,
  question,
  answer,
  tools: [
    {
      title: '에이전트',
      state,
      detail: '전송하지 않는 내부 상태',
      sample: false,
    },
  ],
})

it('keeps a clarification so the next reply can supply the missing field', () => {
  expect(
    conversationHistory([
      thread('현재가 알려줘', '어떤 종목인지 알려 주세요.', 'clarify'),
      thread('가'.repeat(501), '질문을 500자 이내로 줄여 주세요.', 'clarify'),
    ]),
  ).toEqual([
    { role: 'user', content: '현재가 알려줘' },
    { role: 'assistant', content: '어떤 종목인지 알려 주세요.' },
  ])
})

it('keeps completed dialogue and excludes account identifiers, technical errors and unfinished turns', () => {
  expect(
    conversationHistory([
      thread('삼성전자 현재가', '현재가는 70,000원입니다.'),
      thread('내 잔고는?', '잔고는 9,000원입니다.'),
      thread('확인해 줘', '주문 번호 2435012입니다.'),
      thread('다시 해 봐', 'HTTP 503', 'done'),
      thread('기다려', '잠시만요', 'running'),
      thread('중지', '요청을 중지했습니다.', 'stopped'),
      { ...thread('내 질문', '응답 메시지'), historyExcluded: true },
    ]),
  ).toEqual([
    { role: 'user', content: '삼성전자 현재가' },
    { role: 'assistant', content: '현재가는 70,000원입니다.' },
  ])
})
