import { ref } from 'vue'
import { findStock } from '../domain/market'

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
  if (!findStock(symbol)) return
  watched.value = watched.value.includes(symbol)
    ? watched.value.filter((item) => item !== symbol)
    : [...watched.value, symbol]
  try {
    localStorage.setItem('imhear.watchlist.v1', JSON.stringify(watched.value))
  } catch {
    /* In-memory fallback. */
  }
}
