import { describe, expect, it } from 'vitest'
import {
  candleNarration,
  spokenNumber,
} from '@/features/stock/utils/candleNarration'

const input = {
  stock: { symbol: '005930', name: '삼성전자' },
  candle: {
    time: '2026-12-11T01:20:00Z',
    open: 72000,
    high: 72300,
    low: 71900,
    close: 72200,
    volume: 15000,
    status: 'provisional' as const,
  },
  intervalMinutes: 1,
  sample: false,
  notice: '',
  now: Date.parse('2026-12-11T02:00:00Z'),
}
describe('selected candle narration', () => {
  it('keeps time and provisional close in brief reading, without a stock name or long preamble even initially', () => {
    const first = candleNarration(input, 'brief')
    expect(first.text).not.toContain('삼성전자')
    expect(first.text).not.toContain('2026년 12월 11일')
    expect(first.text).not.toContain('이력 완전성 미확인')
    const repeated = candleNarration(input, 'brief', first.context)
    expect(repeated.text).toContain('오전 10시 20분')
    expect(repeated.text).toContain('잠정 종가 칠만 이천이백 원')
    expect(repeated.text).not.toMatch(/시가|고가|저가|거래량|KST|삼성전자/)
  })
  it('details retain all OHLCV and interval without claiming finality', () => {
    const text = candleNarration(input, 'detail').text
    for (const part of [
      '삼성전자',
      '1분 구간',
      '시가 칠만 이천 원',
      '고가 칠만 이천삼백 원',
      '저가 칠만 천구백 원',
      '종가 칠만 이천이백 원',
      '거래량 일만 오천 주',
      '잠정',
    ])
      expect(text).toContain(part)
  })
  it('keeps date and status warnings but never expands brief speech with a symbol or interval', () => {
    const previous = candleNarration(input, 'brief').context
    expect(
      candleNarration(
        { ...input, candle: { ...input.candle, time: '2026-12-11T15:00:00Z' } },
        'brief',
        previous,
      ).text,
    ).toContain('12월 12일')
    expect(
      candleNarration(
        { ...input, stock: { symbol: '000660', name: 'SK하이닉스' } },
        'brief',
        previous,
      ).text,
    ).not.toContain('SK하이닉스')
    expect(
      candleNarration({ ...input, intervalMinutes: 60 }, 'brief', previous)
        .text,
    ).not.toContain('60분 구간')
    expect(
      candleNarration(
        { ...input, notice: '현재가 수신 지연.' },
        'brief',
        previous,
      ).text,
    ).toContain('현재가 수신 지연')
    expect(
      candleNarration({ ...input, sample: true }, 'brief', previous).text,
    ).toContain('예시')
  })
  it('distinguishes an ongoing bucket from a past provisional bucket and unknown finality', () => {
    expect(
      candleNarration(
        { ...input, now: Date.parse('2026-12-11T01:20:30Z') },
        'brief',
      ).text,
    ).toContain('집계 중, 현재까지 종가')
    expect(candleNarration(input, 'brief').text).not.toContain('집계 중')
    expect(
      candleNarration(
        { ...input, candle: { ...input.candle, status: undefined } },
        'brief',
      ).text,
    ).toContain('확정 여부 미확인')
  })
  it('keeps a short sample marker on every brief reading', () => {
    const sample = { ...input, sample: true }
    expect(
      candleNarration(sample, 'brief', candleNarration(sample, 'brief').context)
        .text,
    ).toContain('예시')
  })
  it('speaks zero and large safe integer quantities without dropping digits', () => {
    expect(spokenNumber(0)).toBe('영')
    expect(spokenNumber(100000001)).toBe('일억 일')
    expect(spokenNumber(123456789)).toBe('일억 이천삼백사십오만 육천칠백팔십구')
  })
})
