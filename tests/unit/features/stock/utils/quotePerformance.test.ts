import { expect, it } from 'vitest'
import {
  parseStreamQuote,
  type QuoteView,
} from '@/features/stock/api/market.api'
import { newerQuote } from '@/features/stock/utils/quoteState'
import { tick } from '../../../../fixtures/stock/fixtures'

it.skipIf(process.env.FE_MARKET_BENCHMARK !== '1')(
  'measures validated same-symbol quote application with bounded retained state',
  () => {
    for (let run = 0; run < 3; run++) {
      const samples: number[] = []
      let latest: QuoteView | null = null
      for (let index = 0; index < 1200; index++) {
        const wire = JSON.stringify({
          ...tick,
          orderKey: '20261210000000000000' + String(index).padStart(16, '0'),
          price: String(70000 + index),
        })
        const started = performance.now()
        latest = newerQuote(
          latest,
          parseStreamQuote(JSON.parse(wire), tick.symbol, tick.dataset),
        )
        const elapsed = performance.now() - started
        if (index >= 200) samples.push(elapsed)
      }
      samples.sort((a, b) => a - b)
      expect(latest?.price).toBe('71199')
      expect(samples[949]).toBeLessThan(5)
      console.info(
        JSON.stringify({
          run: run + 1,
          samples: samples.length,
          p50Ms: samples[499],
          p95Ms: samples[949],
        }),
      )
    }
  },
)
