import { describe, expect, it } from 'vitest'
import { stockListNotice } from '@/features/stock/utils/quote'

const tick = {
  status: 'fresh',
  sample: false,
  asOf: '2026-12-21T16:12:00Z',
  receivedAt: '2026-12-21T16:30:00Z',
} as const
describe('stock list quote warnings', () => {
  it('shows the original tick time only when a fresh quote fails to refresh', () => {
    expect(stockListNotice(tick)).toBe('')
    expect(stockListNotice(tick, 'offline')).toMatch(
      /갱신 실패 · 기준 .*22.*01:12 KST/,
    )
  })
  it.each([
    ['stale', '시세 지연'],
    ['future', '시각 확인 필요'],
    ['sample', '예시 시세'],
  ] as const)('labels %s prices', (status, label) => {
    expect(stockListNotice({ ...tick, status })).toContain(label + ' · 기준')
  })
  it('distinguishes REST retrieval time from a tick', () => {
    expect(
      stockListNotice({ ...tick, status: 'unverified', asOf: null }, 'offline'),
    ).toMatch(/갱신 실패 · 체결 시각 미제공 · 조회 .*01:30 KST/)
  })
})
