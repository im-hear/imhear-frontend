import { describe, expect, it } from 'vitest'
import raw from '../../../../fixtures/news/contracts/document-boundary-v1.json?raw'
import { parseDocumentPage } from '@/features/news/api/documents.api'
import {
  documentPage,
  newsFixture,
  disclosureFixture,
} from '../../../../fixtures/news/documents'

const contract = JSON.parse(raw) as {
  version: number
  cases: {
    name: string
    kind: 'news' | 'disclosures'
    patch: Record<string, unknown>
    valid: boolean
  }[]
}
describe('document boundary contract v1', () => {
  it('pins the shared fixture version', () => expect(contract.version).toBe(1))
  for (const item of contract.cases) {
    it(item.name, () => {
      const row = {
        ...(item.kind === 'news' ? newsFixture() : disclosureFixture()),
        ...item.patch,
      }
      const parse = () =>
        parseDocumentPage(documentPage([row]), item.kind, '005930', 20)
      if (item.valid) expect(parse).not.toThrow()
      else expect(parse).toThrow()
    })
  }
})

describe('source metadata contract', () => {
  for (const [kind, patch] of [
    ['news', { id: 'naver-news:' + 'g'.repeat(64) }],
    ['news', { summaryType: 'ai-summary' }],
    ['news', { summary: 'a'.repeat(20001) }],
    ['news', { title: '' }],
    ['news', { publishedAt: null }],
    ['news', { collectedAt: null }],
    ['news', { revision: 0 }],
    ['disclosures', { receiptNo: 'bad' }],
    ['disclosures', { title: '' }],
    ['disclosures', { publishedDate: null }],
    ['disclosures', { collectedAt: null }],
    ['disclosures', { revision: 0 }],
    ['disclosures', { title: '가'.repeat(1001) }],
  ] as const) {
    it(kind + ':' + Object.keys(patch).join(','), () => {
      const row = {
        ...(kind === 'news' ? newsFixture() : disclosureFixture()),
        ...patch,
      }
      expect(() =>
        parseDocumentPage(documentPage([row]), kind, '005930', 20),
      ).toThrow()
    })
  }
})
