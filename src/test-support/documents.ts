export function newsFixture(letter = 'a', symbol = '005930') {
  return {
    id: 'naver-news:' + letter.repeat(64),
    symbol,
    companyName: '삼성전자',
    title: '반도체 업황을 점검한 기업 소식',
    publishedAt: '2026-12-14T01:30:00.123456Z',
    collectedAt: '2026-12-14T02:00:00Z',
    source: 'naver-api-hub' as const,
    originalUrl: 'https://example.test/news/' + letter,
    providerUrl: 'https://news.example.test/' + letter,
    revision: 1,
    contentHash: 'a'.repeat(64),
    summary: '공급자가 제공한 검색 설명입니다.',
    summaryType: 'provider-search-snippet' as const,
    searchQuery: '삼성전자',
    summaryObservedAt: '2026-12-14T02:00:00Z',
    summaryContentHash: 'a'.repeat(64),
  }
}
export function disclosureFixture() {
  return {
    id: 'dart:20261214000001',
    receiptNo: '20261214000001',
    symbol: '005930',
    corpCode: '00126380',
    companyName: '삼성전자',
    title: '분기보고서',
    publishedDate: '2026-12-14',
    collectedAt: '2026-12-14T02:00:00Z',
    source: 'opendart' as const,
    originalUrl: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261214000001',
    revision: 1,
  }
}
export function documentPage(
  items: unknown[],
  nextCursor: string | null = null,
  symbol = '005930',
) {
  return { symbol, items, nextCursor, hasNext: nextCursor !== null }
}
