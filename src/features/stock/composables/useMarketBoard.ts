import { onScopeDispose, ref, shallowRef } from 'vue'
import { speechMode } from '@/features/accessibility/stores/audio'

export function useMarketBoard<T>(
  fetchData: (signal: AbortSignal) => Promise<T>,
  interval: number,
) {
  const data = shallowRef<T>()
  const failed = ref(false)
  const controller = new AbortController()
  let busy = false
  async function update() {
    if (busy || document.hidden || (data.value && speechMode.value !== 'idle'))
      return
    busy = true
    try {
      const next = await fetchData(controller.signal)
      if (!controller.signal.aborted) {
        data.value = next
        failed.value = false
      }
    } catch {
      if (!controller.signal.aborted) failed.value = true
    } finally {
      busy = false
    }
  }
  void update()
  const timer = setInterval(update, interval)
  document.addEventListener('visibilitychange', update)
  onScopeDispose(() => {
    clearInterval(timer)
    controller.abort()
    document.removeEventListener('visibilitychange', update)
  })
  return { data, failed }
}
