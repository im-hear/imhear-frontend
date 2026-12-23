import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { expect, it } from 'vitest'
import PriceChart from '@/features/stock/components/PriceChart.vue'

it('keeps missing minutes as time gaps rather than a continuous synthetic line', () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(PriceChart, {
    stock: { symbol: '005930', name: '삼성전자' },
    sample: false,
    intervalMinutes: 1,
    candles: [0, 2, 3].map((minutes) => ({
      time: new Date(Date.UTC(2026, 11, 3, 0, minutes)).toISOString(),
      open: 100,
      high: 110,
      low: 90,
      close: 105,
      volume: 1,
    })),
  })
  app.use(createPinia())
  app.mount(host)
  try {
    expect(host.querySelectorAll('.chart-line')).toHaveLength(1)
    expect(host.querySelectorAll('.chart-single')).toHaveLength(1)
    expect(
      host.querySelector('.chart-line')?.getAttribute('points')?.split(' '),
    ).toHaveLength(2)
    expect(host.querySelector('.chart-time-labels')?.textContent).toContain(
      '12. 3.',
    )
  } finally {
    app.unmount()
    host.remove()
  }
})
