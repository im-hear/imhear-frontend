import { createPinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { useToastStore } from '@/stores/toast'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

it('isolates app instances and keeps the existing persistent watchlist key', () => {
  const firstPinia = createPinia()
  const secondPinia = createPinia()
  const first = useWatchlistStore(firstPinia)
  const second = useWatchlistStore(secondPinia)
  first.toggleWatch('005930')
  expect(first.watched).not.toContain('005930')
  expect(second.watched).toContain('005930')
  expect(JSON.parse(localStorage.getItem('imhear.watchlist.v1')!)).toEqual(
    first.watched,
  )
  expect(useToastStore(firstPinia).notice.message).toContain('삼성전자')
  expect(useToastStore(secondPinia).notice.message).toBe('')
})

it('validates persisted symbols and removes duplicates without coercion', () => {
  localStorage.setItem(
    'imhear.watchlist.v1',
    JSON.stringify(['005930', '005930', 'unknown', 5930, null]),
  )
  const store = useWatchlistStore(createPinia())
  expect(store.watched).toEqual(['005930'])
  const save = vi.spyOn(Storage.prototype, 'setItem')
  store.toggleWatch('unknown')
  expect(store.watched).toEqual(['005930'])
  expect(save).not.toHaveBeenCalled()
})

it('recovers corrupted storage and reports unsaved updates in the owning app', () => {
  localStorage.setItem('imhear.watchlist.v1', '{broken')
  const pinia = createPinia()
  const store = useWatchlistStore(pinia)
  expect(store.watched).toContain('005930')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  store.toggleWatch('005930')
  expect(store.watched).not.toContain('005930')
  expect(useToastStore(pinia).notice.message).toContain('기기에 저장하지 못해')
})
