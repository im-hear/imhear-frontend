import { afterEach, describe, expect, it, vi } from 'vitest'
import { demoBars, demoQuote } from '../../../../../tools/market-mock/data'
import {
  getBars,
  getQuote,
  parseStreamQuote,
} from '@/features/stock/api/market.api'
const now = Date.parse('2026-12-10T06:23:15Z')
afterEach(() => vi.unstubAllGlobals())
describe('development market fixtures', () => {
  it('shares a deterministic, explicitly sample REST and SSE snapshot', async () => {
    const quote = demoQuote('005930', now)
    expect(quote).toEqual(demoQuote('005930', now + 100))
    expect(quote.sample).toBe(true)
    expect(quote.dataset).toBe('replay-kiwoom-demo')
    parseStreamQuote(quote, '005930', quote.dataset)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify(quote))),
    )
    expect(await getQuote('005930')).toEqual(quote)
    expect(demoQuote('005930', now + 3000).orderKey > quote.orderKey).toBe(true)
  })
  it.each([1, 60])(
    'provides valid and bounded %i minute bars',
    async (interval) => {
      const end = new Date(
        Math.floor(now / (interval * 60000)) * interval * 60000 +
          interval * 60000,
      ).toISOString()
      const start = new Date(
        Date.parse(end) - (interval === 1 ? 1 : 7) * 86400000,
      ).toISOString()
      const result = demoBars('005930', start, end, interval, now)
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(JSON.stringify(result))),
      )
      expect(await getBars('005930', start, end, interval)).toEqual(result)
      expect(result.bars.length).toBe(interval === 1 ? 1440 : 168)
      expect(result.bars.at(-1)?.close).toBe(demoQuote('005930', now).price)
      expect(new Set(result.bars.map((b) => b.close)).size).toBeGreaterThan(50)
    },
  )
  it('supports empty, single and missing intervals without real-data fallback', () => {
    const start = '2026-12-10T00:00:00Z',
      end = '2026-12-10T06:24:00Z'
    expect(demoBars('005930', start, end, 1, now, 'empty').bars).toHaveLength(0)
    expect(demoBars('005930', start, end, 1, now, 'single').bars).toHaveLength(
      1,
    )
    const bars = demoBars('005930', start, end, 1, now, 'gaps').bars
    expect(
      bars.some(
        (b, i) =>
          i > 0 && Date.parse(b.start) - Date.parse(bars[i - 1]!.start) > 60000,
      ),
    ).toBe(true)
  })
})
