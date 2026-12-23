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
it('accepts verified Korea Policy Briefing citations and rejects mismatched symbols', () => {
  const policy = {
    source: 'policy',
    documentId: 'policy:202612230:086280',
    license: 'KOGL-1 (대한민국 정책브리핑)',
    publishedDate: '2026-12-22',
    url: 'https://www.korea.kr/news/policyNewsView.do?newsId=202612230',
  }
  const result = readNews(
    {
      symbol: '086280',
      status: 'SUCCESS',
      result: {
        claims: [{ claim: '관련 언급', evidence: [policy] }],
        risks: [],
        uncertainties: [],
      },
    },
    '086280',
  )
  expect(result.citations[0]?.url).toBe(policy.url)
  expect(result.citations[0]?.label).toContain('대한민국 정책브리핑')
  expect(() =>
    readNews(
      {
        symbol: '086280',
        status: 'SUCCESS',
        result: {
          claims: [
            {
              claim: '관련 언급',
              evidence: [{ ...policy, documentId: 'policy:202612230:005930' }],
            },
          ],
          risks: [],
          uncertainties: [],
        },
      },
      '086280',
    ),
  ).toThrow()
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
