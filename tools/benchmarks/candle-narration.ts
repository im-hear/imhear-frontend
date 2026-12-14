// Run with Node >=26: node tools/benchmarks/candle-narration.ts
// Baseline: PriceChart.readSelected at #30 commit 1e7672c; same candle and clock.
import { performance } from 'node:perf_hooks'
import { candleNarration } from '../../src/features/market/model/candleNarration.ts'
const input = {
  stock: { symbol: '005930', name: '삼성전자' },
  candle: {
    time: '2026-12-11T01:20:00Z',
    open: 72000,
    high: 72300,
    low: 71900,
    close: 72200,
    volume: 15000,
    status: 'provisional' as const,
  },
  intervalMinutes: 1,
  sample: false,
  notice: '',
  now: Date.parse('2026-12-11T02:00:00Z'),
}
function baseline() {
  const c = input.candle
  const time = `${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(c.time))} KST`
  return `${input.stock.name}, 수집된 시세, 잠정 집계이며 완전한 이력은 확인되지 않았어요. ${new Date(c.time).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })} ${time}. 시가 ${c.open}원, 고가 ${c.high}원, 저가 ${c.low}원, 종가 ${c.close}원. 거래량 ${c.volume}주.`
}
const context = candleNarration(input, 'brief').context
const tasks = {
  baseline,
  first: () => candleNarration(input, 'brief').text,
  repeat: () => candleNarration(input, 'brief', context).text,
  detail: () => candleNarration(input, 'detail', context).text,
}
const samples: Record<string, number[]> = {}
for (const key of Object.keys(tasks)) samples[key] = []
// Interleave candidates to reduce drift. 5 warmup + 30 measured batches of 100 calls.
for (let batch = 0; batch < 35; batch++) {
  for (const [name, run] of Object.entries(tasks)) {
    const start = performance.now()
    for (let i = 0; i < 100; i++) run()
    if (batch >= 5) samples[name]!.push((performance.now() - start) / 100)
  }
}
for (const [name, run] of Object.entries(tasks)) {
  const values = samples[name]!.sort((a, b) => a - b)
  console.log(
    JSON.stringify({
      name,
      characters: run().length,
      minMs: values[0],
      p95Ms: values[28],
      maxMs: values[29],
      text: run(),
    }),
  )
}
