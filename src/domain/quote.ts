import type { QuoteState, Stock } from './market'
import { formatTime, formatWon } from './finance'
export function quoteNarration(stock: Stock, state: QuoteState): string {
  if (state === 'loading')
    return `${stock.name}, 시세 확인 중이에요. 아직 가격을 확인할 수 없어요.`
  if (state === 'unavailable')
    return `${stock.name}, 아직 수신한 시세가 없어요.`
  const prefix =
    state === 'stale'
      ? '시세 업데이트가 지연되고 있어요. 마지막 확인한'
      : state === 'error'
        ? '시세를 불러오지 못했어요. 마지막 확인한'
        : ''
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(stock.asOf))
  return `${stock.name}. ${prefix} 예시 시세 ${formatWon(stock.price)}. ${stock.direction === 'up' ? '상승' : stock.direction === 'down' ? '하락' : '보합'} ${stock.changeRate.replace('-', '')}퍼센트. 가격 기준 ${date} ${formatTime(stock.asOf)}. 실시간 데이터가 아니에요.`
}
