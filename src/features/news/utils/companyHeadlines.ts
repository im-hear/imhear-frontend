import type { DocumentItem } from '../api/documents.api'

// Keep the provider order. Inclusion in a search result alone does not establish relevance.
const aliases: Record<string, string[]> = {
  '005930': ['삼성전자', '삼전'],
  '000660': ['sk하이닉스', '하이닉스'],
  '035420': ['네이버', 'naver'],
  '005380': ['현대자동차', '현대차'],
  '035720': ['카카오'],
  '373220': ['lg에너지솔루션', 'lg엔솔'],
}
export function companyHeadlines(items: DocumentItem[], symbol: string) {
  const names = aliases[symbol]
  return items.filter((item) => {
    if (item.kind !== 'news' || item.symbol !== symbol) return false
    const title = item.title
      .normalize('NFKC')
      .toLowerCase()
      .replace(/(?:https?:\/\/|www\.)\S+|\bnaver\.com\b/g, '')
      .replace(/\s+/g, '')
    return names?.some((name) => title.includes(name))
  })
}
