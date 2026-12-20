import { afterEach, expect, it, vi } from 'vitest'
import {
  DocumentApiError,
  getCompanies,
  parseCompanyMatches,
} from '@/features/news/api/documents.api'
afterEach(() => vi.unstubAllGlobals())
it('queries real company names with normalized display input and no-store', async () => {
  const result = {
    query: 'SK 하이닉스',
    items: [{ symbol: '000660', companyName: 'SK하이닉스' }],
    hasMore: false,
  }
  const fetcher = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(result), {
      headers: { 'content-type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetcher)
  const controller = new AbortController()
  expect(await getCompanies('  ＳＫ 하이닉스  ', controller.signal)).toEqual(
    result,
  )
  const sent = fetcher.mock.calls[0]?.[0] as Request
  expect(new URL(sent.url).pathname + new URL(sent.url).search).toBe(
    '/api/v1/companies?query=SK+%ED%95%98%EC%9D%B4%EB%8B%89%EC%8A%A4&limit=10',
  )
  expect(sent.cache).toBe('no-store')
  expect(sent.headers.get('Accept')).toBe('application/json')
  expect(sent.signal.aborted).toBe(false)
})
it('rejects cross-query, duplicate, malformed and unbounded candidates', () => {
  const company = { symbol: '005930', companyName: '삼성전자' }
  for (const value of [
    { query: '다른회사', items: [company], hasMore: false },
    { query: '삼성', items: [company, company], hasMore: false },
    { query: '삼성', items: [{ ...company, symbol: 'oops' }], hasMore: false },
    { query: '삼성', items: [{ ...company, companyName: '' }], hasMore: false },
    { query: '삼성', items: [], hasMore: true },
  ])
    expect(() => parseCompanyMatches(value, '삼성')).toThrowError(
      DocumentApiError,
    )
})
it('rejects empty/long queries without contacting the server', async () => {
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  await expect(getCompanies('  ')).rejects.toThrowError(DocumentApiError)
  await expect(getCompanies('a'.repeat(101))).rejects.toThrowError(
    DocumentApiError,
  )
  expect(fetcher).not.toHaveBeenCalled()
})
