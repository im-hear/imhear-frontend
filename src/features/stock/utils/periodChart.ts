export const intervals = { DAY: '일봉', WEEK: '주봉', MONTH: '월봉' } as const
export type Interval = keyof typeof intervals
export type PeriodBar = {
  startDate: string
  endDate: string
  open: string
  high: string
  low: string
  close: string
  volume: number
  observedDays: number
  partial: boolean
  inProgress: boolean
  status: 'provisional'
  fetchedAt: string
}
export type ChartRange = { start: string; end: string }
export type PeriodChart = ChartRange & {
  symbol: string
  dataset: string
  interval: Interval
  bars: PeriodBar[]
  schemaVersion: 1
  currency: 'KRW'
  adjusted: false
  source: 'kiwoom-rest-daily'
  coverage: 'unknown'
}
const iso = (d: Date) => d.toISOString().slice(0, 10)
const dayMs = 86400000
export function validDay(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    iso(new Date(value)) === value
  )
}
// 날짜 단위 계산은 기기의 현지 시간대와 무관하게 수행한다.
export function threeMonths(now = Date.now()): ChartRange {
  const end = iso(new Date(now + 9 * 3600000))
  const d = new Date(end)
  const day = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() - 2, 0)
  d.setUTCDate(Math.min(day, d.getUTCDate()))
  return { start: iso(d), end }
}
export function validWindow(
  bar: PeriodBar,
  range: ChartRange,
  interval: Interval,
) {
  const { startDate: start, endDate: end } = bar
  if (
    !validDay(start) ||
    !validDay(end) ||
    start < range.start ||
    end > range.end ||
    end < start ||
    !Number.isInteger(bar.observedDays) ||
    bar.observedDays < 1 ||
    bar.observedDays > 1 + (Date.parse(end) - Date.parse(start)) / dayMs
  )
    return false
  const first = new Date(start)
  if (interval === 'MONTH') first.setUTCDate(1)
  if (interval === 'WEEK')
    first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7))
  const last = new Date(first)
  if (interval === 'MONTH') last.setUTCMonth(last.getUTCMonth() + 1, 0)
  if (interval === 'WEEK') last.setUTCDate(last.getUTCDate() + 6)
  const from = iso(first),
    to = iso(last)
  return (
    start === (from < range.start ? range.start : from) &&
    end === (to > range.end ? range.end : to) &&
    bar.partial === (from !== start || to !== end)
  )
}

export function periodLabel(bar: PeriodBar) {
  return bar.startDate === bar.endDate
    ? bar.startDate
    : bar.startDate + ' ~ ' + bar.endDate
}
export function observation(bar: PeriodBar) {
  return [
    `${bar.observedDays}일 관측`,
    bar.partial ? '부분 집계' : '',
    bar.inProgress ? '진행 중' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
