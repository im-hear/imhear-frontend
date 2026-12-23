import { intervals, type PeriodChart } from './periodChart'
import type { QuoteView } from '@/features/stock/api/market.api'
import type { ChartBars } from '@/features/stock/api/dailyBars'
import { formatTime, formatWon } from '@/utils/format'

const day = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

export function changeRate(first: string, delta: bigint) {
  const base = BigInt(first)
  const sign = delta < 0n ? '-' : delta > 0n ? '+' : ''
  const cents = ((delta < 0 ? -delta : delta) * 10000n + base / 2n) / base
  return (
    sign +
    (cents / 100n).toString() +
    '.' +
    String(cents % 100n).padStart(2, '0') +
    '%'
  )
}

export function chartTrend(
  data: ChartBars | null,
  name: string,
  period: string,
): string {
  if (!data?.bars.length)
    return `${name}. 수집된 이력이 없어 ${period} 경향을 계산할 수 없어요.`
  if (data.bars.length < 2)
    return `${name}. 경향을 비교하려면 수집된 봉이 2개 이상 필요해요.`
  const first = data.bars[0]!,
    last = data.bars.at(-1)!
  const difference = BigInt(last.close) - BigInt(first.open)
  const dateTime = (value: string) =>
    day.format(new Date(value)) +
    (data.source === 'kiwoom-rest-daily' ? '' : ' ' + formatTime(value))
  const direction = difference > 0 ? '상승' : difference < 0 ? '하락' : '보합'
  const closed = data.bars.filter(
    (b) => 'gapBefore' in b && b.gapBefore === 'closed',
  ).length
  const gaps = data.bars.some((bar, i) => {
    if (!i) return false
    if ('gapBefore' in bar && bar.gapBefore === 'closed') return false
    return (
      ('gapBefore' in bar && bar.gapBefore === 'unknown') ||
      Date.parse(bar.start) - Date.parse(data.bars[i - 1]!.start) >
        data.intervalMinutes * 60000
    )
  })
  const high = Math.max(...data.bars.map((b) => Number(b.high)))
  const low = Math.min(...data.bars.map((b) => Number(b.low)))
  const extremes =
    Number.isFinite(high) && Number.isFinite(low)
      ? ` 최고 ${formatWon(String(high))}, 최저 ${formatWon(String(low))}.`
      : ''
  return `${name}. ${data.sample ? '검증용 예시 데이터. ' : ''}수집 구간 ${dateTime(first.start)}부터 ${dateTime(last.start)} 시작 봉까지. 첫 봉 시가 ${formatWon(first.open)}, 마지막 봉 종가 ${formatWon(last.close)}. ${direction} ${formatWon((difference < 0 ? -difference : difference).toString())} (${changeRate(first.open, difference)}).${extremes} ${data.bars.length}개 봉의 잠정 집계이며 완전한 이력은 미확인이에요. ${period} 전체의 경향은 아니에요.${closed ? ' 거래일 사이 휴장 구간 ' + closed + '곳.' : ''}${gaps ? ' 봉 사이 시간 간격이 있어요. 미수집 또는 거래가 없는 구간일 수 있어요.' : ''}`
}

export function livePriceChange(
  previous: QuoteView | null,
  next: QuoteView,
  now = Date.now(),
): number {
  const valid = (quote: QuoteView) =>
    (quote.source === 'kis-ticks' || quote.source === 'kiwoom-ticks') &&
    quote.status === 'fresh' &&
    !quote.sample &&
    quote.asOf !== null &&
    now - Date.parse(quote.asOf) >= 0 &&
    now - Date.parse(quote.asOf) <= quote.maxAgeSeconds * 1000
  if (
    !previous ||
    !valid(previous) ||
    !valid(next) ||
    previous.symbol !== next.symbol ||
    previous.dataset !== next.dataset ||
    (previous.orderKey && next.orderKey
      ? next.orderKey <= previous.orderKey
      : Date.parse(next.asOf!) <= Date.parse(previous.asOf!))
  )
    return 0
  return Number(next.price) - Number(previous.price)
}

export function historyTrend(data: PeriodChart | null, name: string) {
  if (!data?.bars.length)
    return `${name}. 수집된 이력이 없어 3개월 경향을 계산할 수 없어요.`
  const first = data.bars[0]!,
    last = data.bars.at(-1)!
  const span = `${name} ${intervals[data.interval]} ${data.bars.length}개. ${first.startDate}부터 ${last.endDate}까지 수집된 구간 기준이에요.`
  if (first === last) return span + ' 경향을 비교하려면 봉이 2개 이상 필요해요.'
  const delta = BigInt(last.close) - BigInt(first.open)
  const move =
    delta === 0n
      ? '보합이에요.'
      : formatWon(String(delta < 0n ? -delta : delta)) +
        (delta > 0n ? ' 상승했어요.' : ' 하락했어요.')
  return (
    span +
    ` 첫 시가 ${formatWon(first.open)}에서 마지막 종가 ${formatWon(last.close)}로 ${move} 변동률 ${changeRate(first.open, delta)}. 최고 ${formatWon(String(Math.max(...data.bars.map((b) => Number(b.high)))))}, 최저 ${formatWon(String(Math.min(...data.bars.map((b) => Number(b.low)))))}. 잠정 집계이며 전체 이력은 확인되지 않았어요.`
  )
}
