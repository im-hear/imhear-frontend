import { describe, expect, it } from 'vitest'
import { parseInbox } from '@/features/notifications/api/notifications'

const item = {
  id: 'n1',
  symbol: '005930',
  kind: 'NEWS',
  read: false,
  message: '삼성전자 기사',
  createdAt: '2026-12-22T01:00:00Z',
}
const inbox = {
  items: [item],
  rules: [],
  unreadCount: 1,
  watched: ['005930'],
  tradeAlerts: true,
  newsAlerts: true,
  disclosureAlerts: false,
}
describe('notification response boundary', () => {
  it.each([
    'javascript:alert(1)',
    'https://user@news.example.com',
    null,
    undefined,
  ])('ignores unsafe or absent article URL %s', (originalUrl) => {
    const result = parseInbox({ ...inbox, items: [{ ...item, originalUrl }] })
    expect(result.items[0]?.originalUrl).toBeNull()
  })
  it('accepts a total unread count beyond the visible page', () => {
    expect(parseInbox({ ...inbox, unreadCount: 105 }).unreadCount).toBe(105)
  })
  it.each([
    { kind: 'OTHER' },
    { kind: ['NEWS'] },
    { symbol: '../login' },
    { createdAt: 'invalid' },
    { read: 0 },
    { id: '../bad' },
  ])('rejects invalid item %o', (change) => {
    expect(() =>
      parseInbox({ ...inbox, items: [{ ...item, ...change }] }),
    ).toThrow('INVALID_RESPONSE')
  })
  it('rejects invalid rule direction and unread count', () => {
    expect(() =>
      parseInbox({
        ...inbox,
        rules: [{ id: '1', symbol: '005930', direction: 'EQUAL', target: 1 }],
      }),
    ).toThrow()
    expect(() => parseInbox({ ...inbox, unreadCount: -1 })).toThrow()
  })
})
