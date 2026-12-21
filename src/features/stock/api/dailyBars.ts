import { AppError, readJson, record, requestResponse } from '@/lib/http'
import type { MarketBar, MarketBars } from './market.api'

type DailyBar = Pick<
  MarketBar,
  'start' | 'open' | 'high' | 'low' | 'close' | 'volume' | 'status'
>
export type ChartBars =
  | MarketBars
  | {
      dataset: string
      symbol: string
      source: 'kiwoom-rest-daily'
      sample: false
      intervalMinutes: 1440
      bars: DailyBar[]
    }

export function threeMonthRange(now: number) {
  const kst = new Date(now + 9 * 3600000)
  const end = kst.toISOString().slice(0, 10)
  // 월말을 넘기면 대상 월의 마지막 날까지로 제한한다.
  const start = new Date(
    Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth() - 2, 0),
  )
  start.setUTCDate(Math.min(start.getUTCDate(), kst.getUTCDate()))
  return { start: start.toISOString().slice(0, 10), end }
}

function invalid(): never {
  throw new AppError('INVALID_RESPONSE')
}
function price(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{0,11}$/.test(value)
}

export async function getDailyBars(
  symbol: string,
  dataset: string,
  signal: AbortSignal,
): Promise<ChartBars> {
  if (!/^\d{6}$/.test(symbol) || !/^live-kiwoom-(paper|real)$/.test(dataset))
    invalid()
  const range = threeMonthRange(Date.now())
  const query = new URLSearchParams({ interval: 'DAY', ...range })
  const response = await requestResponse(`/api/v1/charts/${symbol}?${query}`, {
    signal,
  })
  const data = record(await readJson(response))
  if (
    response.status !== 200 ||
    !data ||
    data.schemaVersion !== 1 ||
    data.dataset !== dataset ||
    data.symbol !== symbol ||
    data.interval !== 'DAY' ||
    data.start !== range.start ||
    data.end !== range.end ||
    data.currency !== 'KRW' ||
    data.adjusted !== false ||
    data.coverage !== 'unknown' ||
    data.source !== 'kiwoom-rest-daily' ||
    !Array.isArray(data.bars) ||
    data.bars.length > 93
  )
    invalid()
  let previous = ''
  const bars = data.bars.map((item: unknown): DailyBar => {
    const row = record(item) ?? invalid()
    const { startDate, open, high, low, close, volume } = row
    if (
      typeof startDate !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(startDate) ||
      startDate < range.start ||
      startDate > range.end ||
      startDate <= previous ||
      !Number.isFinite(Date.parse(startDate)) ||
      new Date(startDate).toISOString().slice(0, 10) !== startDate ||
      row.endDate !== startDate ||
      row.observedDays !== 1 ||
      row.partial !== false ||
      typeof row.inProgress !== 'boolean' ||
      row.status !== 'provisional' ||
      typeof row.fetchedAt !== 'string' ||
      !row.fetchedAt.endsWith('Z') ||
      !Number.isFinite(Date.parse(row.fetchedAt)) ||
      !price(open) ||
      !price(high) ||
      !price(low) ||
      !price(close) ||
      Number(low) > Math.min(Number(open), Number(close)) ||
      Number(high) < Math.max(Number(open), Number(close)) ||
      typeof volume !== 'number' ||
      !Number.isSafeInteger(volume) ||
      volume < 0
    )
      invalid()
    previous = startDate
    // 차트 좌표용 한국 날짜 경계다. 체결 시각으로 표시하거나 읽지 않는다.
    return {
      start: startDate + 'T00:00:00+09:00',
      open,
      high,
      low,
      close,
      volume,
      status: 'provisional',
    }
  })
  return {
    dataset,
    symbol,
    source: 'kiwoom-rest-daily',
    sample: false,
    intervalMinutes: 1440,
    bars,
  }
}
