import { AppError, record } from '@/lib/http'
import { parseDocumentUrl } from '@/features/news/api/documents.api'

export type Citation = { label: string; url: string }

function citation(value: unknown): Citation {
  const ref = record(value)
  const url = parseDocumentUrl(ref?.url)
  const parsed = new URL(url)
  const dart = ref?.source === 'opendart'
  const valid = dart
    ? typeof ref.documentId === 'string' &&
      /^dart:\d{14}$/.test(ref.documentId) &&
      url ===
        'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' +
          ref.documentId.slice(5)
    : ref?.source === 'wikinews' &&
      ['en.wikinews.org', 'ko.wikinews.org'].includes(parsed.hostname) &&
      parsed.pathname.startsWith('/wiki/') &&
      ['CC-BY-2.5', 'CC-BY-4.0'].includes(String(ref.license))
  if (
    !valid ||
    parsed.protocol !== 'https:' ||
    parsed.port ||
    typeof ref?.publishedDate !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(ref.publishedDate)
  )
    throw new AppError('INVALID_RESPONSE')
  const origin = dart
    ? '전자공시 DART'
    : '위키뉴스 기여자 · ' + String(ref.license)
  return { label: origin + ' · ' + ref.publishedDate, url }
}

export function readNews(value: unknown, symbol: unknown) {
  const news = record(value)
  if (
    !news ||
    typeof symbol !== 'string' ||
    !/^\d{6}$/.test(symbol) ||
    news.symbol !== symbol
  )
    throw new AppError('INVALID_RESPONSE')
  const citations: Citation[] = []
  if (news.status !== 'SUCCESS') {
    const empty = ['NO_DATA', 'INSUFFICIENT_EVIDENCE', 'NEEDS_INPUT'].includes(
      String(news.status),
    )
    return {
      citations,
      answer: empty
        ? '분석할 뉴스·공시 근거가 부족해요.'
        : '뉴스·공시 분석을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.',
    }
  }
  const result = record(news.result)
  const claims = result?.claims
  if (!Array.isArray(claims) || !claims.length || claims.length > 3)
    throw new AppError('INVALID_RESPONSE')
  const lines = claims.map((item) => {
    const claim = record(item)
    if (
      typeof claim?.claim !== 'string' ||
      !claim.claim.trim() ||
      !Array.isArray(claim.evidence) ||
      claim.evidence.length !== 1
    )
      throw new AppError('INVALID_RESPONSE')
    citations.push(citation(claim.evidence[0]))
    return claim.claim
  })
  for (const group of [result?.risks, result?.uncertainties]) {
    if (!Array.isArray(group) || group.some((item) => typeof item !== 'string'))
      throw new AppError('INVALID_RESPONSE')
    lines.push(...group)
  }
  return { citations, answer: lines.join(' ') }
}
