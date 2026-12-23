import { describe, expect, it } from 'vitest'
import type { Message } from '@/features/agent/stores/conversation'
import { followUpSuggestions } from '@/features/agent/utils/suggestions'

const answer: Message = {
  id: 1,
  question: '삼성전자 현재가',
  answer: '현재가를 확인했어요.',
  symbol: '005930',
  tools: [{ title: '시세', state: 'done', detail: '', sample: false }],
}

describe('agent follow-up keyword suggestions', () => {
  it('does not offer follow-ups until an answer is ready', () => {
    expect(followUpSuggestions({ ...answer, answer: '' })).toEqual([])
    expect(
      followUpSuggestions({
        ...answer,
        tools: [{ ...answer.tools[0]!, state: 'stopped' }],
      }),
    ).toEqual([])
  })

  it('retains the current company and offers read-only prompts after an order answer', () => {
    expect(followUpSuggestions(answer)).toContainEqual({
      label: '뉴스·공시',
      question: '삼성전자 뉴스와 공시 알려줘',
    })
    expect(followUpSuggestions(answer)).toContainEqual({
      label: '한 달 흐름',
      question: '삼성전자 최근 한 달 흐름 알려줘',
    })
    expect(
      followUpSuggestions({ ...answer, symbol: undefined }),
    ).toContainEqual({
      label: '설정',
      question: '보기 설정 화면 열어줘',
    })
    const suggestions = followUpSuggestions({ ...answer, orderSide: 'buy' })
    expect(suggestions.map(({ label }) => label)).toEqual([
      '내 자산',
      '주문 내역',
      '현재가',
    ])
    expect(
      suggestions.every(({ question }) => !/매수|매도|제출/.test(question)),
    ).toBe(true)
  })
  it('keeps an unlisted numeric symbol in market and document follow-up prompts', () => {
    expect(followUpSuggestions({ ...answer, symbol: '086280' })).toContainEqual(
      {
        label: '한 달 흐름',
        question: '086280 최근 한 달 흐름 알려줘',
      },
    )
    expect(followUpSuggestions({ ...answer, symbol: '086280' })).toContainEqual(
      {
        label: '뉴스·공시',
        question: '086280 뉴스와 공시 알려줘',
      },
    )
  })
})
