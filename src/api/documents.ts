export type DocumentKind = 'news' | 'disclosures'
type CommonDocument = {
  id: string
  symbol: string
  companyName: string | null
  title: string
  collectedAt: string
  originalUrl: string
  revision: number
}
export type NewsDocument = CommonDocument & {
  kind: 'news'
  source: 'naver-api-hub'
  publishedAt: string
  providerUrl: string
  contentHash: string
  summary: string | null
  summaryType: 'provider-search-snippet' | null
  searchQuery: string | null
  summaryObservedAt: string | null
  summaryContentHash: string | null
}
export type DisclosureDocument = CommonDocument & {
  kind: 'disclosures'
  source: 'opendart'
  receiptNo: string
  corpCode: string
  publishedDate: string
}
export type DocumentItem = NewsDocument | DisclosureDocument
export type DocumentPage = {
  symbol: string
  items: DocumentItem[]
  nextCursor: string | null
  hasNext: boolean
}
export class DocumentApiError extends Error {
  constructor(public code: string) {
    super(code)
  }
}
const invalid = () => new DocumentApiError('INVALID_DOCUMENT_RESPONSE')
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw invalid()
  return value as Record<string, unknown>
}
function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    throw invalid()
  return value
}
function nullableText(value: unknown, max: number): string | null {
  if (value === null) return null
  if (typeof value !== 'string' || value.length > max) throw invalid()
  return value
}
function hash(value: unknown): string {
  const result = text(value, 64)
  if (!/^[0-9a-f]{64}$/.test(result)) throw invalid()
  return result
}
function date(value: unknown): string {
  const result = text(value, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || result.startsWith('0000'))
    throw invalid()
  const time = Date.parse(result + 'T00:00:00Z')
  if (
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== result
  )
    throw invalid()
  return result
}
function time(value: unknown): string {
  const result = text(value, 40)
  if (
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?Z$/.test(
      result,
    ) ||
    !Number.isFinite(Date.parse(result))
  )
    throw invalid()
  date(result.slice(0, 10))
  return result
}
function url(value: unknown): string {
  const result = text(value, 2048)
  if (!/^https?:\/\/[^/?#]/i.test(result)) throw invalid()
  let parsed: URL
  try {
    parsed = new URL(result)
  } catch {
    throw invalid()
  }
  if (
    !['https:', 'http:'].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    /\s/.test(result) ||
    Array.from(result).some(
      (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
    )
  )
    throw invalid()
  return result
}
function common(n: Record<string, unknown>, symbol: string): CommonDocument {
  if (
    n.symbol !== symbol ||
    !Number.isSafeInteger(n.revision) ||
    Number(n.revision) < 1
  )
    throw invalid()
  return {
    id: text(n.id, 80),
    symbol,
    companyName: nullableText(n.companyName, 300),
    title: text(n.title, 2000),
    collectedAt: time(n.collectedAt),
    originalUrl: url(n.originalUrl),
    revision: Number(n.revision),
  }
}
function news(value: unknown, symbol: string): NewsDocument {
  const n = object(value),
    base = common(n, symbol),
    summary = nullableText(n.summary, 20000)
  if (
    !/^naver-news:[0-9a-f]{64}$/.test(base.id) ||
    n.source !== 'naver-api-hub' ||
    n.summaryType !== (summary === null ? null : 'provider-search-snippet')
  )
    throw invalid()
  return {
    ...base,
    kind: 'news',
    source: 'naver-api-hub',
    publishedAt: time(n.publishedAt),
    providerUrl: url(n.providerUrl),
    contentHash: hash(n.contentHash),
    summary,
    summaryType: summary === null ? null : 'provider-search-snippet',
    searchQuery: nullableText(n.searchQuery, 200),
    summaryObservedAt:
      n.summaryObservedAt === null ? null : time(n.summaryObservedAt),
    summaryContentHash:
      n.summaryContentHash === null ? null : hash(n.summaryContentHash),
  }
}
function disclosure(value: unknown, symbol: string): DisclosureDocument {
  const n = object(value),
    base = common(n, symbol),
    receiptNo = text(n.receiptNo, 14),
    corpCode = text(n.corpCode, 8)
  if (
    n.source !== 'opendart' ||
    !/^\d{14}$/.test(receiptNo) ||
    base.id !== 'dart:' + receiptNo ||
    !/^\d{8}$/.test(corpCode)
  )
    throw invalid()
  return {
    ...base,
    kind: 'disclosures',
    source: 'opendart',
    receiptNo,
    corpCode,
    publishedDate: date(n.publishedDate),
  }
}
export function parseDocumentPage(
  value: unknown,
  kind: DocumentKind,
  symbol: string,
  limit: number,
): DocumentPage {
  const n = object(value)
  if (
    n.symbol !== symbol ||
    !Array.isArray(n.items) ||
    n.items.length > limit ||
    typeof n.hasNext !== 'boolean' ||
    (n.hasNext
      ? typeof n.nextCursor !== 'string' ||
        !/^[A-Za-z0-9_-]{1,512}$/.test(n.nextCursor) ||
        n.items.length === 0
      : n.nextCursor !== null)
  )
    throw invalid()
  const items = n.items.map((item) =>
    kind === 'news' ? news(item, symbol) : disclosure(item, symbol),
  )
  if (new Set(items.map((item) => item.id)).size !== items.length)
    throw invalid()
  return {
    symbol,
    items,
    nextCursor: n.hasNext ? text(n.nextCursor, 512) : null,
    hasNext: n.hasNext,
  }
}
export async function getDocuments(
  kind: DocumentKind,
  symbol: string,
  cursor: string | null = null,
  signal?: AbortSignal,
): Promise<DocumentPage> {
  if (
    !/^[0-9A-Z]{6}$/.test(symbol) ||
    (cursor !== null && !/^[A-Za-z0-9_-]{1,512}$/.test(cursor))
  )
    throw new DocumentApiError('INVALID_DOCUMENT_QUERY')
  const params = new URLSearchParams({ symbol, limit: '20' })
  if (cursor !== null) params.set('cursor', cursor)
  return parseDocumentPage(
    await readDocumentJson('/api/v1/' + kind + '?' + params.toString(), signal),
    kind,
    symbol,
    20,
  )
}

async function readDocumentJson(
  url: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(url, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    let code = 'DOCUMENTS_UNAVAILABLE'
    try {
      const failure = object(await response.json())
      if (
        [
          'INVALID_DOCUMENT_QUERY',
          'DOCUMENT_DATA_INVALID',
          'DOCUMENTS_UNAVAILABLE',
        ].includes(String(failure.code))
      )
        code = String(failure.code)
    } catch {
      /* Do not expose provider or proxy error bodies. */
    }
    throw new DocumentApiError(code)
  }
  if (
    !response.headers
      .get('content-type')
      ?.toLowerCase()
      .includes('application/json')
  )
    throw invalid()
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw invalid()
  }
  return body
}

export type CompanyCandidate = { symbol: string; companyName: string }
export type CompanyMatches = {
  query: string
  items: CompanyCandidate[]
  hasMore: boolean
}
export function normalizeCompanyQuery(value: string): string {
  const query = value.normalize('NFKC').trim()
  if (
    !query ||
    value.length > 100 ||
    query.length > 100 ||
    Array.from(query).some(
      (c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127,
    )
  )
    throw new DocumentApiError('INVALID_COMPANY_QUERY')
  return query
}
export function parseCompanyMatches(
  value: unknown,
  query: string,
): CompanyMatches {
  const n = object(value)
  if (
    n.query !== query ||
    !Array.isArray(n.items) ||
    n.items.length > 10 ||
    typeof n.hasMore !== 'boolean' ||
    (n.hasMore && n.items.length === 0)
  )
    throw invalid()
  const items = n.items.map((value) => {
    const item = object(value)
    const symbol = text(item.symbol, 6)
    if (!/^[0-9A-Z]{6}$/.test(symbol)) throw invalid()
    return { symbol, companyName: text(item.companyName, 300) }
  })
  if (new Set(items.map((item) => item.symbol)).size !== items.length)
    throw invalid()
  return { query, items, hasMore: n.hasMore }
}
export async function getCompanies(
  value: string,
  signal?: AbortSignal,
): Promise<CompanyMatches> {
  const query = normalizeCompanyQuery(value)
  const params = new URLSearchParams({ query, limit: '10' })
  return parseCompanyMatches(
    await readDocumentJson('/api/v1/companies?' + params.toString(), signal),
    query,
  )
}
