import { expect, it, vi, afterEach } from 'vitest'
import { getQuote, getQuoteSnapshot } from '@/features/stock/api/market.api'
import { calculateChange, tradingDay } from '@/features/stock/utils/quoteChange'
import { restQuote } from '../../../../fixtures/stock/fixtures'

const available = {
  ...restQuote,
  previousClose: '68000',
  previousCloseDate: '2026-12-09',
  previousCloseStatus: 'AVAILABLE',
  changeAmount: '2000',
  changeRate: '2.94',
  direction: 'UP',
}
function serve(data: object) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(data)),
  )
}
afterEach(() => {
  vi.unstubAllGlobals()
})
it('reads the same validated change on quote and snapshot', async () => {
  serve(available)
  expect(await getQuote('005930')).toEqual(available)
  expect(await getQuoteSnapshot('005930')).toEqual(available)
})
it.each([
  { previousClose: '0' },
  { previousClose: 77 },
  { previousCloseDate: '2026-02-30' },
  { previousCloseDate: '2026-12-10' },
  { changeAmount: null },
  { changeRate: '2.940' },
  { direction: 'DOWN' },
  { previousCloseStatus: 'OTHER' },
])(
  'discards inconsistent change without hiding the quote %o',
  async (patch) => {
    serve({ ...available, ...patch })
    expect(await getQuote('005930')).toMatchObject({
      price: '70000',
      previousCloseStatus: 'INVALID',
      previousClose: null,
      changeAmount: null,
      changeRate: null,
      direction: null,
    })
  },
)
it.each(['MISSING', 'INVALID', 'UNAVAILABLE', 'NOT_APPLICABLE'])(
  'removes leftover data on %s',
  async (previousCloseStatus) => {
    serve({ ...available, previousCloseStatus })
    expect(await getQuote('005930')).toMatchObject({
      previousCloseStatus,
      previousClose: null,
      changeAmount: null,
    })
  },
)
it.each([
  ['20001', '20000', '0.01', 'UP'],
  ['19999', '20000', '-0.01', 'DOWN'],
  ['99999', '100000', '0.00', 'DOWN'],
  ['100001', '100000', '0.00', 'UP'],
  ['999999999999', '1', '99999999999800.00', 'UP'],
  ['100', '100', '0.00', 'FLAT'],
])('rounds %s vs %s using HALF_UP', (price, base, changeRate, direction) => {
  expect(calculateChange(price, base)).toMatchObject({ changeRate, direction })
})
it('uses the Korean calendar day and excludes sample quotes', () => {
  expect(tradingDay({ ...restQuote, asOf: '2026-12-10T15:00:00Z' })).toBe(
    '2026-12-11',
  )
  expect(tradingDay({ ...restQuote, sample: true })).toBeNull()
})
