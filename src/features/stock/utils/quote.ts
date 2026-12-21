import { spokenNumber, speechDateTime } from '@/utils/spoken'
import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import type { QuoteState, Stock } from '@/features/stock/types/stock.types'
import { formatTime, formatWon } from '@/utils/format'
import type { QuoteView } from '@/features/stock/api/market.api'
export function compactMarketQuoteNarration(
  quote: QuoteView | null,
  name: string,
  error = '',
  now = Date.now(),
): string {
  if (!quote)
    return `${name}. ${error || '시세 확인 중이에요.'} 아직 가격을 확인할 수 없어요.`
  const sample = quote.sample || quote.status === 'sample' ? '예시 시세. ' : ''
  const failure = error ? '갱신 실패, 마지막 확인 값. ' : ''
  const price = `${name}, ${spokenNumber(Number(quote.price))} 원.`
  if (isRestQuote(quote))
    return `${sample}${failure}${name}, 조회 가격 ${spokenNumber(Number(quote.price))} 원. 체결 기준 시각 미제공.`
  const warning =
    quote.status === 'stale'
      ? '시세 지연. '
      : quote.status === 'future'
        ? '시세 시각 확인 필요. '
        : ''
  if (!quote.asOf)
    return `${sample}${failure}${warning}${price} 체결 기준 시각 미제공.`
  const { day, time } = speechDateTime(quote.asOf)
  const date = day === speechDateTime(now).day ? '' : day + ' '
  return `${sample}${failure}${warning}${price} ${date}${time} 기준.`
}
export function marketQuoteNarration(
  quote: QuoteView | null,
  name: string,
  error = '',
): string {
  if (!quote)
    return `${name}. ${error || '시세 확인 중이에요.'} 아직 가격을 확인할 수 없어요.`
  if (isRestQuote(quote)) {
    const queried = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(quote.receivedAt))
    return `${name}. ${error ? '갱신에 실패해 마지막 조회 결과를 읽어요. ' : ''}${providerName(quote.source)} 현재가 조회 결과 ${formatWon(quote.price)}. 체결 기준 시각 미제공. 조회 시각 ${queried} ${formatTime(quote.receivedAt)}. 실시간 체결 시세로 확인된 값은 아니에요.`
  }
  const state = error
    ? '조회에 실패했어요. 마지막 확인한 시세예요.'
    : quote.status === 'sample'
      ? '예시 데이터이며 실제 시세가 아니에요.'
      : quote.status === 'stale'
        ? '시세 업데이트가 지연되고 있어요.'
        : quote.status === 'future'
          ? '시세 기준 시각을 확인해야 해요.'
          : '최근 수신한 시세예요.'
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(quote.asOf!))
  const sample =
    quote.sample && error ? '예시 데이터이며 실제 시세가 아니에요. ' : ''
  return `${name}. ${state} ${sample}${formatWon(quote.price)}. 가격 기준 ${date} ${formatTime(quote.asOf!)}. 전일 대비 등락 정보는 아직 연결되지 않았어요.`
}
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
