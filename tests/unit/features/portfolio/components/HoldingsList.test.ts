import { createApp, h, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import HoldingsList from '@/features/portfolio/components/HoldingsList.vue'
import type { Holding } from '@/features/portfolio/api/accounts'

const holding: Holding = {
  symbol: '000001',
  name: '예시전자',
  quantity: '1200',
  orderableQuantity: '900',
  averagePurchasePrice: '2000.25',
  currentPrice: '2001',
  evaluationAmount: '2401200',
  profitLoss: '900',
  profitLossRate: '0.03749531',
}

describe('HoldingsList', () => {
  it('shows the complete snapshot and replaces all holdings on an empty response', async () => {
    const rows = ref([
      holding,
      {
        ...holding,
        symbol: '000002',
        name: '예시금융',
        profitLoss: '-4500',
        profitLossRate: '-0.4',
      },
    ])
    const host = document.createElement('div')
    const app = createApp({
      render: () => h(HoldingsList, { holdings: rows.value }),
    })
    app.mount(host)
    try {
      const items = host.querySelectorAll('li')
      expect(items).toHaveLength(2)
      expect(items[0]?.querySelector('h3')?.textContent).toContain(
        '예시전자 000001',
      )
      expect(
        Array.from(items[0]!.querySelectorAll('dd'), (node) =>
          node.textContent?.trim(),
        ),
      ).toEqual([
        '2,401,200원',
        '+900원',
        '+0.03749531%',
        '1,200주',
        '900주',
        '2,000.25원',
        '2,001원',
      ])
      expect(items[1]?.textContent).toContain('-4,500원')
      expect(items[1]?.textContent).toContain('-0.4%')
      rows.value = [{ ...holding, profitLoss: '0', profitLossRate: '0' }]
      await nextTick()
      expect(host.textContent).not.toContain('+0%')
      expect(host.textContent).toContain('0%')
      rows.value = []
      await nextTick()
      expect(host.querySelector('li')).toBeNull()
      expect(host.textContent).toBe('보유한 종목이 없어요')
    } finally {
      app.unmount()
    }
  })
})
