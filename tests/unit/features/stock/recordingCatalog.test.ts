import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('keeps streamed listings separate and accepts only market-listed mixed codes', async () => {
  vi.stubEnv('MODE', 'recording')
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json([
        { symbol: '005930', name: '중복', market: '코스피' },
        { symbol: '086520', name: '에코프로', market: '코스닥' },
        { symbol: '0000D0', name: '영문 코드', market: '코스피' },
        { symbol: '../123', name: '경로', market: '코스피' },
      ]),
    ),
  )
  const { loadListings, searchStocks, validListing, onDemand, findStock } =
    await import('@/features/stock/utils/stockCatalog')
  await loadListings()
  expect(searchStocks('')).toHaveLength(8)
  expect(searchStocks('0000d0')[0]?.symbol).toBe('0000D0')
  expect(validListing('0000D0')).toBe(true)
  expect(validListing('0000X0')).toBe(false)
  expect(findStock('../123')).toBeUndefined()
  expect(findStock('005930')?.name).toBe('삼성전자')
  expect(onDemand('005930')).toBe(false)
  expect(onDemand('086520')).toBe(true)
  expect(searchStocks('에코프로')[0]?.market).toBe('코스닥')
})
