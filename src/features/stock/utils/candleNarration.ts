import { spokenNumber, speechDateTime } from '../../../utils/spoken.ts'
export { spokenNumber } from '../../../utils/spoken.ts'
import type { Candle, Stock } from '@/features/stock/types/stock.types'

export type NarrationContext = {
  date: string
}
type Input = {
  stock: Pick<Stock, 'symbol' | 'name'>
  candle: Candle
  intervalMinutes: number
  sample: boolean
  notice: string
  now: number
}
export function candleNarration(
  input: Input,
  mode: 'brief' | 'detail',
  previous?: NarrationContext,
) {
  const { candle: c, stock, sample, notice, intervalMinutes, now } = input
  const start = new Date(c.time)
  const { day: date, time } = speechDateTime(c.time)
  const ongoing =
    c.status === 'provisional' &&
    start.valueOf() <= now &&
    now < start.valueOf() + intervalMinutes * 60000
  const context: NarrationContext = { date }
  const daily = intervalMinutes === 1440
  const dateNeeded =
    daily ||
    date !== speechDateTime(now).day ||
    (previous !== undefined && previous.date !== date)
  const prefix =
    mode === 'detail'
      ? `${stock.name}, ${date}, 한국 시간. ${sample ? '예시 데이터. ' : ''}${c.status === 'provisional' ? '잠정 집계, 이력 완전성 미확인. ' : '확정 여부 미확인. '}${notice ? notice + ' ' : ''}`
      : `${sample ? '예시. ' : ''}${notice ? notice + ' ' : ''}${dateNeeded ? date + ', ' : ''}`
  const closeLabel = ongoing
    ? '집계 중, 현재까지 종가'
    : c.status === 'provisional'
      ? '잠정 종가'
      : '확정 여부 미확인, 종가'
  const price = `${closeLabel} ${spokenNumber(c.close)} 원.`
  const text =
    mode === 'detail'
      ? `${prefix}${daily ? '일봉입니다.' : `${time}부터 ${intervalMinutes}분 구간입니다.`} 시가 ${spokenNumber(c.open)} 원, 고가 ${spokenNumber(c.high)} 원, 저가 ${spokenNumber(c.low)} 원, ${price} 거래량 ${spokenNumber(c.volume)} 주.`
      : `${prefix}${daily ? '일봉' : time}, ${price}`
  return { text, context }
}
