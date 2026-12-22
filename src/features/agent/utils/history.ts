import type { Message } from '../stores/conversation'

export type HistoryEntry = { role: 'user' | 'assistant'; content: string }

const privateDetails =
  /계좌\s*(번호|식별자)\s*[:=]?\s*[\dA-Za-z-]{5,}|주문\s*(번호|ID)\s*[:=]?\s*[\dA-Za-z-]{5,}|(?:계좌\s*잔액|잔고|예수금|보유\s*자산)\D{0,12}\d|\b[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\b|\b\d(?:[ -]?\d){7,}\b|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:Authorization:\s*Bearer|access[_-]?token|refresh[_-]?token)\b/i
const technicalError =
  /(?:\bHTTP\s*[45]\d\d\b|\b\w*(?:_UNAVAILABLE|_FAILED|_ERROR|_TIMEOUT)\b|응답을 불러오지 못|요청을 중지했)/i

function capped(text: string) {
  return text
    .trim()
    .slice(0, 500)
    .replace(/[\uD800-\uDBFF]$/, '')
}

export function conversationHistory(
  messages: readonly Message[],
): HistoryEntry[] {
  return messages
    .filter((message) => {
      const text = `${message.question}\n${message.answer}`
      return (
        !message.historyExcluded &&
        message.question.trim() &&
        message.question.length <= 500 &&
        message.answer.trim() &&
        message.tools.length &&
        message.tools.every(
          ({ state }) =>
            state === 'answered' ||
            state === 'done' ||
            state === 'linked' ||
            state === 'clarify',
        ) &&
        !privateDetails.test(text) &&
        !technicalError.test(text)
      )
    })
    .slice(-4)
    .flatMap(({ question, answer }): HistoryEntry[] => [
      { role: 'user', content: capped(question) },
      { role: 'assistant', content: capped(answer) },
    ])
}
