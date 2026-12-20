import { afterEach, expect, it, vi } from 'vitest'
import {
  getDocuments,
  parseDocumentPage,
} from '@/features/news/api/documents.api'
import {
  newsFixture,
  disclosureFixture,
  documentPage,
} from '../../../../fixtures/news/documents'

afterEach(() => vi.unstubAllGlobals())
it('keeps requested-symbol search metadata and date-only disclosure precision', () => {
  const n = parseDocumentPage(
    documentPage([newsFixture()]),
    'news',
    '005930',
    20,
  )
  expect(n.items[0]).toMatchObject({
    kind: 'news',
    summaryType: 'provider-search-snippet',
    searchQuery: '삼성전자',
  })
  const d = parseDocumentPage(
    documentPage([disclosureFixture()]),
    'disclosures',
    '005930',
    20,
  )
  expect(d.items[0]).toMatchObject({
    kind: 'disclosures',
    publishedDate: '2026-12-14',
  })
})
it('accepts missing snapshots without substituting text', () => {
  const n = {
    ...newsFixture(),
    summary: null,
    summaryType: null,
    searchQuery: null,
    summaryObservedAt: null,
    summaryContentHash: null,
  }
  expect(
    parseDocumentPage(documentPage([n]), 'news', '005930', 20).items[0],
  ).toMatchObject({ summary: null })
})
it('rejects mismatched identities, unsafe links, fabricated dates, and invalid page contracts', () => {
  const bad = [
    documentPage([newsFixture('a', '000660')]),
    documentPage([{ ...newsFixture(), originalUrl: 'javascript:alert(1)' }]),
    documentPage([
      { ...newsFixture(), originalUrl: 'https:example.test/article' },
    ]),
    documentPage([
      { ...newsFixture(), originalUrl: 'https://user:secret@example.test' },
    ]),
    documentPage([{ ...newsFixture(), publishedAt: '2026-02-31T01:30:00Z' }]),
    documentPage([{ ...newsFixture(), summaryType: 'ai-summary' }]),
    { ...documentPage([newsFixture()]), hasNext: true },
    documentPage([], 'next'),
    documentPage([newsFixture(), newsFixture()]),
    documentPage([newsFixture()], null, '000660'),
  ]
  for (const value of bad)
    expect(() => parseDocumentPage(value, 'news', '005930', 20)).toThrow()
  expect(() =>
    parseDocumentPage(
      documentPage([{ ...disclosureFixture(), publishedDate: '2026-02-31' }]),
      'disclosures',
      '005930',
      20,
    ),
  ).toThrow()
  expect(() =>
    parseDocumentPage(
      documentPage([{ ...disclosureFixture(), receiptNo: '20261214000002' }]),
      'disclosures',
      '005930',
      20,
    ),
  ).toThrow()
})
it('sends no-store requests and does not expose server error detail', async () => {
  const fetcher = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(documentPage([newsFixture()])), {
      headers: { 'content-type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetcher)
  const controller = new AbortController()
  await getDocuments('news', '005930', null, controller.signal)
  const sent = fetcher.mock.calls[0]?.[0] as Request
  expect(new URL(sent.url).pathname + new URL(sent.url).search).toBe(
    '/api/v1/news?symbol=005930&limit=20',
  )
  expect(sent.cache).toBe('no-store')
  expect(sent.headers.get('Accept')).toBe('application/json')
  expect(sent.signal.aborted).toBe(false)
  fetcher.mockResolvedValue(
    new Response(
      JSON.stringify({
        code: 'DOCUMENTS_UNAVAILABLE',
        detail: 'private-secret',
      }),
      { status: 503, headers: { 'content-type': 'application/problem+json' } },
    ),
  )
  await expect(getDocuments('news', '005930')).rejects.toMatchObject({
    code: 'DOCUMENTS_UNAVAILABLE',
    message: 'DOCUMENTS_UNAVAILABLE',
  })
  fetcher.mockResolvedValue(
    new Response('<html>not json</html>', {
      headers: { 'content-type': 'text/html' },
    }),
  )
  await expect(getDocuments('news', '005930')).rejects.toMatchObject({
    code: 'INVALID_DOCUMENT_RESPONSE',
  })
})

it('accepts blank optional text from the server without losing a page', () => {
  const item = {
    ...newsFixture(),
    summary: '   ',
    companyName: '',
    searchQuery: '',
  }
  expect(
    parseDocumentPage(documentPage([item]), 'news', '005930', 20).items,
  ).toHaveLength(1)
})

it.each([
  [400, 'INVALID_DOCUMENT_QUERY', false],
  [503, 'DOCUMENTS_UNAVAILABLE', true],
  [503, 'DOCUMENT_DATA_INVALID', false],
  [500, 'INTERNAL_ERROR', false],
] as const)(
  'normalizes %s/%s without retaining server details',
  async (status, code, retryable) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status,
            code,
            retryable,
            detail: 'private-sql-and-token',
            traceId: 'untrusted-raw-id',
          }),
          { status, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    )
    const failure = await getDocuments('news', '005930').catch(
      (error: unknown) => error,
    )
    expect(failure).toMatchObject({ code, status, retryable, message: code })
    expect(JSON.stringify(failure)).not.toContain('private-sql-and-token')
    expect(JSON.stringify(failure)).not.toContain('untrusted-raw-id')
  },
)

it.each([
  [500, { code: 'DOCUMENTS_UNAVAILABLE', retryable: true }, 'INTERNAL_ERROR'],
  [
    503,
    { code: 'DOCUMENTS_UNAVAILABLE', status: 400, retryable: true },
    'DOCUMENTS_UNAVAILABLE',
  ],
  [
    503,
    { code: ['DOCUMENTS_UNAVAILABLE'], retryable: true },
    'DOCUMENTS_UNAVAILABLE',
  ],
  [
    503,
    { code: 'NEWS_ORIGINAL_URL_INVALID', retryable: true },
    'DOCUMENTS_UNAVAILABLE',
  ],
  [
    503,
    { code: 'DOCUMENT_DATA_INVALID', retryable: true },
    'DOCUMENT_DATA_INVALID',
  ],
] as const)(
  'does not trust mismatched or internal server failure metadata',
  async (status, body, code) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/problem+json' },
        }),
      ),
    )
    await expect(getDocuments('news', '005930')).rejects.toMatchObject({
      code,
      status,
      retryable: false,
    })
  },
)
