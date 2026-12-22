import type { Candle } from '@/features/stock/types/stock.types'
import { speechDateTime, spokenNumber } from '@/utils/spoken'

export type SonificationNote = {
  index: number
  frequency: number
  gapBefore: boolean
}
export type SonificationPlan = {
  candles: Candle[]
  notes: SonificationNote[]
  duration: number
  summary: string
  reason: string
}
type Options = { intervalMinutes: number; sample: boolean; now: number }

/** The API has already checked OHLCV; reject unusable pitch/time inputs defensively. */
export function buildSonification(
  input: readonly Candle[],
  options: Options,
): SonificationPlan {
  const fail = (reason: string): SonificationPlan => ({
    candles: [],
    notes: [],
    duration: 0,
    summary: '',
    reason,
  })
  const step = options.intervalMinutes * 60000
  if (![1, 5].includes(options.intervalMinutes))
    return fail('구간 소리는 1분봉과 5분봉에서 지원해요.')
  if (!input.length) return fail('재생할 분봉이 없어요.')
  if (input.length > 10080) return fail('재생할 데이터 범위를 확인해주세요.')
  let previous = -Infinity,
    low = Infinity,
    high = -Infinity
  const gaps: number[] = []
  let gapCount = 0
  for (const c of input) {
    const time = Date.parse(c.time)
    if (
      !Number.isFinite(time) ||
      time <= previous ||
      !Number.isSafeInteger(c.close) ||
      c.close <= 0
    )
      return fail('가격이나 시각 순서를 확인할 수 없어 재생하지 않아요.')
    if (
      previous !== -Infinity &&
      (time - previous > step || c.gapBefore === 'unknown')
    )
      gapCount++
    gaps.push(gapCount)
    previous = time
    low = Math.min(low, c.close)
    high = Math.max(high, c.close)
  }
  if (input.length === 1)
    return fail(
      '분봉이 1개여서 흐름을 재생할 수 없어요. 선택 시점 읽기를 이용해주세요.',
    )
  // Every bucket contributes its extrema, not an average that would flatten spikes.
  const indices = new Set<number>([0, input.length - 1])
  if (input.length <= 60) input.forEach((_, i) => indices.add(i))
  else
    for (let bucket = 0; bucket < 29; bucket++) {
      const start = 1 + Math.floor((bucket * (input.length - 2)) / 29)
      const end = 1 + Math.floor(((bucket + 1) * (input.length - 2)) / 29)
      let min = start,
        max = start
      for (let i = start; i < end; i++) {
        if (input[i]!.close < input[min]!.close) min = i
        if (input[i]!.close > input[max]!.close) max = i
      }
      indices.add(min)
      indices.add(max)
    }
  const ordered = [...indices].sort((a, b) => a - b)
  const notes = ordered.map((index, i) => ({
    index,
    frequency:
      low === high
        ? 440
        : 220 * 2 ** ((2 * (input[index]!.close - low)) / (high - low)),
    gapBefore: i > 0 && gaps[index]! > gaps[ordered[i - 1]!]!,
  }))
  const first = input[0]!,
    last = input.at(-1)!
  const start = speechDateTime(first.time),
    end = speechDateTime(last.time)
  const delta = last.close - first.close
  const difference =
    delta === 0
      ? '변화 없음'
      : `${delta > 0 ? '상승' : '하락'} ${spokenNumber(Math.abs(delta))} 원`
  const ongoing =
    Date.parse(last.time) <= options.now &&
    options.now < Date.parse(last.time) + step
  const future = Date.parse(last.time) > options.now
  const summary = [
    options.intervalMinutes + '분봉.',
    options.sample ? '예시 데이터.' : '수집된 시세.',
    `${start.day} ${start.time}부터 ${start.day === end.day ? '' : `${end.day} `}${end.time} 시작 봉까지, 한국 시간.`,
    `첫 종가 대비 마지막 종가 ${difference}.`,
    '잠정 집계이며 이력 완전성과 최신성은 보장하지 않아요.',
    ongoing ? '마지막 봉은 집계 중이에요.' : '',
    future ? '미래 시각의 봉이 포함되어 시각 확인이 필요해요.' : '',
    gapCount
      ? `수집 봉 사이 시간 간격이 ${gapCount}곳 있어요. 그 구간을 지나는 곳은 짧은 무음으로 구분해요.`
      : '',
    input.length > notes.length
      ? `${input.length}개 봉을 ${notes.length}개 음으로 줄였어요.`
      : '',
    '음높이는 이 구간 안의 상대 가격이며 재생 간격은 실제 시간 길이와 달라요.',
  ]
    .filter(Boolean)
    .join(' ')
  return {
    candles: input.map((c) => ({ ...c })),
    notes,
    duration: notes.length * 0.2,
    summary,
    reason: '',
  }
}
