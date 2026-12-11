import type { Candle, Stock } from '../../../domain/market'

export type NarrationContext = {
  symbol: string
  date: string
  interval: number
  state: string
}
type Input = {
  stock: Pick<Stock, 'symbol' | 'name'>
  candle: Candle
  intervalMinutes: number
  sample: boolean
  notice: string
  now: number
}
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const timeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: 'numeric',
  minute: 'numeric',
  hour12: true,
})

// Values have already passed the market API's safe-integer validation.
export function spokenNumber(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) return '확인 필요'
  if (value === 0) return '영'
  const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
  const units = ['', '십', '백', '천']
  const groups = ['', '만', '억', '조']
  const result: string[] = []
  let remaining = value
  for (let group = 0; remaining > 0; group++) {
    let chunk = remaining % 10000
    remaining = Math.floor(remaining / 10000)
    if (!chunk) continue
    let words = ''
    for (let place = 0; chunk > 0; place++) {
      const digit = chunk % 10
      chunk = Math.floor(chunk / 10)
      if (digit)
        words = `${digit === 1 && place > 0 ? '' : digits[digit]}${units[place]}${words}`
    }
    result.unshift(words + groups[group])
  }
  return result.join(' ')
}

export function candleNarration(
  input: Input,
  mode: 'brief' | 'detail',
  previous?: NarrationContext,
) {
  const { candle: c, stock, sample, notice, intervalMinutes, now } = input
  const start = new Date(c.time)
  const date = dateFormat.format(start)
  const ongoing =
    c.status === 'provisional' &&
    start.valueOf() <= now &&
    now < start.valueOf() + intervalMinutes * 60000
  const state = JSON.stringify([sample, c.status ?? 'unknown', ongoing, notice])
  const context: NarrationContext = {
    symbol: stock.symbol,
    date,
    interval: intervalMinutes,
    state,
  }
  const changed =
    !previous ||
    previous.symbol !== context.symbol ||
    previous.date !== date ||
    previous.interval !== intervalMinutes ||
    previous.state !== state
  const full = mode === 'detail' || changed
  const parts = dateFormat.formatToParts(start)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value)
  const day = `${part('year')}년 ${part('month')}월 ${part('day')}일`
  const prefix = full
    ? `${stock.name}, ${day}, 한국 시간. ${sample ? '예시 데이터. ' : ''}${c.status === 'provisional' ? '잠정 집계, 이력 완전성 미확인. ' : '확정 여부 미확인. '}${notice ? notice + ' ' : ''}`
    : sample
      ? '예시. '
      : ''
  const closeLabel = ongoing
    ? '집계 중, 현재까지 종가'
    : c.status === 'provisional'
      ? '잠정 종가'
      : '확정 여부 미확인, 종가'
  const timeParts = timeFormat.formatToParts(start)
  const timePart = (type: Intl.DateTimeFormatPartTypes) =>
    timeParts.find((p) => p.type === type)?.value
  const time = `${timePart('dayPeriod')} ${Number(timePart('hour'))}시 ${Number(timePart('minute'))}분`
  const price = `${closeLabel} ${spokenNumber(c.close)} 원.`
  const text =
    mode === 'detail'
      ? `${prefix}${time}부터 ${intervalMinutes}분 구간입니다. 시가 ${spokenNumber(c.open)} 원, 고가 ${spokenNumber(c.high)} 원, 저가 ${spokenNumber(c.low)} 원, ${price} 거래량 ${spokenNumber(c.volume)} 주.`
      : `${prefix}${time}${full ? `부터 ${intervalMinutes}분 구간` : ''}, ${price}`
  return { text, context }
}
