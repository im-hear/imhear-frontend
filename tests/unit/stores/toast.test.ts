import { createPinia, disposePinia, setActivePinia, storeToRefs } from 'pinia'
import { expect, it } from 'vitest'
import { useToastStore } from '@/stores/toast'
import { useAuthFeedback } from '@/features/auth/utils/feedback'

it('shares notices within an app and isolates later callbacks from another app', () => {
  const firstPinia = createPinia(),
    secondPinia = createPinia()
  const first = useToastStore(firstPinia)
  const { notice } = storeToRefs(first)
  const { showToast } = first
  const second = useToastStore(secondPinia)
  showToast('첫 번째 앱')
  expect(useToastStore(firstPinia)).toBe(first)
  expect(notice.value.message).toBe('첫 번째 앱')
  expect(second.notice.message).toBe('')
  disposePinia(firstPinia)
  disposePinia(secondPinia)
})

it('keeps DOM focus targets outside serialized state and releases them on disposal', () => {
  const pinia = createPinia()
  const store = useToastStore(pinia)
  const target = document.createElement('button')
  target.textContent = 'private-focus-target'
  store.showToast('알림', { trigger: target })
  expect(store.getTrigger()).toBe(target)
  expect(Object.keys(pinia.state.value.toast)).toEqual(['notice'])
  expect(JSON.stringify(pinia.state.value)).not.toContain(
    'private-focus-target',
  )
  disposePinia(pinia)
  expect(store.getTrigger()).toBeNull()
})

it('binds async authentication feedback when setup runs rather than when it completes', async () => {
  const firstPinia = createPinia(),
    secondPinia = createPinia()
  setActivePinia(firstPinia)
  const { authSuccess } = useAuthFeedback()
  setActivePinia(secondPinia)
  await Promise.resolve()
  authSuccess('로그인했어요.')
  expect(useToastStore(firstPinia).notice.message).toBe('로그인했어요.')
  expect(useToastStore(secondPinia).notice.message).toBe('')
  disposePinia(firstPinia)
  disposePinia(secondPinia)
})
