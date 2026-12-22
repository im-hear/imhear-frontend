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
