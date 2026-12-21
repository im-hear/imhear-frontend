import { expect, it } from 'vitest'
import { buildSonification } from '@/features/stock/utils/chartSonification'
it.skipIf(!process.env.RUN_SONIFICATION_BENCHMARK)(
  'prepares maximum API range within the 16ms local budget',
  () => {
    const now = Date.parse('2026-12-11T00:00:00Z')
    const candles = Array.from({ length: 10080 }, (_, i) => ({
      time: new Date(now - (10080 - i) * 60000).toISOString(),
      open: 100,
      high: 300,
      low: 100,
      close: 200 + Math.round(Math.sin(i / 10) * 100),
      volume: 1,
    }))
    const samples: number[] = []
    for (let batch = 0; batch < 35; batch++) {
      const start = performance.now()
      for (let i = 0; i < 10; i++)
        buildSonification(candles, { intervalMinutes: 1, sample: true, now })
      if (batch >= 5) samples.push((performance.now() - start) / 10)
    }
    samples.sort((a, b) => a - b)
    console.log(
      JSON.stringify({
        points: 10080,
        batches: 30,
        callsPerBatch: 10,
        minMs: samples[0],
        p95Ms: samples[28],
        maxMs: samples.at(-1),
      }),
    )
    expect(samples[28]).toBeLessThan(16)
  },
)
