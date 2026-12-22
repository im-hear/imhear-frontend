import { it, expect } from 'vitest'
import { readNews } from '@/features/agent/api/news'
const ref = {
  source: 'opendart',
  documentId: 'dart:20261222000001',
  publishedDate: '2026-12-22',
  url: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261222000001',
}
function parse(url: string) {
  return readNews(
    {
      symbol: '005930',
      status: 'SUCCESS',
      result: {
        claims: [{ claim: '배당 언급', evidence: [{ ...ref, url }] }],
        risks: [],
        uncertainties: [],
      },
    },
    '005930',
  )
}
it('keeps attributed links and rejects unrelated filings', () => {
  expect(parse(ref.url).citations[0]?.url).toBe(ref.url)
  expect(() => parse(ref.url + '1')).toThrow()
  expect(() => parse('https://example.org')).toThrow()
})
it('separates empty results, failures and wrong symbols', () => {
  const reply = (status: string) =>
    readNews({ status, symbol: '005930' }, '005930')
  expect(reply('NO_DATA').answer).toContain('부족')
  expect(reply('FAILED').answer).toContain('시도')
  expect(() =>
    readNews({ status: 'NO_DATA', symbol: '000660' }, '005930'),
  ).toThrow()
})
