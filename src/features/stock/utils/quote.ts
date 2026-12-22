import { spokenNumber, speechDateTime } from '@/utils/spoken'
import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import type { QuoteState, Stock } from '@/features/stock/types/stock.types'
import { formatTime, formatWon } from '@/utils/format'
import type { MarketQuote, QuoteView } from '@/features/stock/api/market.api'

const priceDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})
export function stockListNotice(
  quote: Pick<MarketQuote, 'asOf' | 'receivedAt' | 'sample' | 'status'> | null,
  error = '',
) {
  if (!quote) return error ? '시세 확인 불가' : '시세 확인 중'
  const flags = []
  if (error) flags.push('갱신 실패')
  if (quote.sample || quote.status === 'sample') flags.push('예시 시세')
  if (quote.status === 'stale') flags.push('시세 지연')
  if (quote.status === 'future') flags.push('시각 확인 필요')
  if (!quote.asOf) flags.push('체결 시각 미제공')
  if (!flags.length) return ''
  const time = quote.asOf ?? quote.receivedAt
  flags.push(
    `${quote.asOf ? '기준' : '조회'} ${priceDate.format(Date.parse(time))} ${formatTime(time)}`,
  )
  return flags.join(' · ')
}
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
    return `${sample}${failure}${name}, 조회 가격 ${spokenNumber(Number(quote.price))} 원. 체결 기준 시각 미제공. ${describeChange(quote).spoken}`
  const warning =
    quote.status === 'stale'
      ? '시세 지연. '
      : quote.status === 'future'
        ? '시세 시각 확인 필요. '
        : ''
  if (!quote.asOf)
    return `${sample}${failure}${warning}${price} 체결 기준 시각 미제공. ${describeChange(quote).spoken}`
  const { day, time } = speechDateTime(quote.asOf)
  const date = day === speechDateTime(now).day ? '' : day + ' '
  return `${sample}${failure}${warning}${price} ${date}${time} 기준. ${describeChange(quote).spoken}`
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
    return `${name}. ${error ? '갱신에 실패해 마지막 조회 결과를 읽어요. ' : ''}${providerName(quote.source)} 현재가 조회 결과 ${formatWon(quote.price)}. 체결 기준 시각 미제공. 조회 시각 ${queried} ${formatTime(quote.receivedAt)}. 실시간 체결 시세로 확인된 값은 아니에요. ${describeChange(quote).spoken}`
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
  return `${name}. ${state} ${sample}${formatWon(quote.price)}. 가격 기준 ${date} ${formatTime(quote.asOf!)}. ${describeChange(quote).spoken}`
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

const reasons = {
  MISSING: '전일 종가가 등록되지 않았어요.',
  INVALID: '전일 종가와 등락 정보의 정확성을 확인할 수 없어요.',
  UNAVAILABLE: '전일 종가를 불러오지 못했어요.',
  NOT_APPLICABLE: '이 시세는 전일 종가와 비교할 수 없어요.',
}
export function describeChange(quote: QuoteView) {
  const {
    previousCloseStatus: status,
    previousClose: close,
    previousCloseDate: date,
    direction,
    changeAmount,
    changeRate,
  } = quote
  if (!quote.asOf || quote.sample || quote.status === 'future')
    return { spoken: reasons.NOT_APPLICABLE }
  if (status !== 'AVAILABLE')
    return {
      spoken: status ? reasons[status] : '등락 정보를 확인할 수 없어요.',
    }
  if (!direction || !close || !date || !changeAmount || !changeRate)
    return { spoken: reasons.INVALID }
  const up = direction === 'UP',
    flat = direction === 'FLAT'
  const label = flat ? '보합' : up ? '상승' : '하락'
  const sign = flat ? '' : up ? '+' : '-'
  const amount = changeAmount.replace(/^-/, '')
  const rate = changeRate.replace(/^-/, '')
  return {
    direction,
    label,
    arrow: flat ? '' : up ? '▲' : '▼',
    amount: sign + formatWon(amount),
    rate: (rate === '0.00' ? '' : sign) + rate + '%',
    close: formatWon(close),
    date,
    spoken: flat
      ? '전일 대비 보합입니다.'
      : `전일 대비 ${spokenNumber(Number(amount))} 원, ${rate}퍼센트 ${label}했습니다.`,
  }
}
