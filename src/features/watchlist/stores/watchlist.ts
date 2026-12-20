import { ref } from 'vue'
import { findStock } from '@/features/stock/utils/stockCatalog'
import { showToast } from '@/stores/toast'

function load(): string[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem('imhear.watchlist.v1') ??
        '["005930","000660","035420"]',
    )
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter(
              (item): item is string =>
                typeof item === 'string' && !!findStock(item),
            ),
          ),
        ]
      : []
  } catch {
    return ['005930', '000660', '035420']
  }
}
export const watched = ref(load())
export function toggleWatch(symbol: string) {
  const stock = findStock(symbol)
  if (!stock) return
  watched.value = watched.value.includes(symbol)
    ? watched.value.filter((item) => item !== symbol)
    : [...watched.value, symbol]
  let saved = true
  try {
    localStorage.setItem('imhear.watchlist.v1', JSON.stringify(watched.value))
  } catch {
    saved = false
  }
  const action = watched.value.includes(symbol)
    ? '관심 종목에 추가했어요.'
    : '관심 종목에서 해제했어요.'
  showToast(
    saved
      ? `${stock.name} ${action}`
      : `${stock.name} ${action} 기기에 저장하지 못해 이번 화면에만 적용돼요.`,
    { title: '관심 종목', icon: 'Star' },
  )
}
