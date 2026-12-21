import { createApp, h, nextTick, reactive, type App } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AppToast from '@/components/common/AppToast.vue'

let app: App | undefined
let host: HTMLDivElement
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  app?.unmount()
  host?.remove()
  vi.useRealTimers()
})
function mount(announce = true) {
  const state = reactive({
    message: '화면 전체를 읽고 있어요. 다시 누르면 중지해요.',
    eventId: 1,
    announce,
  })
  host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(AppToast, state) })
  app.mount(host)
  return state
}
const toast = () => host.querySelector<HTMLElement>('.page-reader-status')

describe('page read notification', () => {
  it('hides after one second and can show an identical notification again', async () => {
    const state = mount()
    expect(toast()).not.toBeNull()
    await vi.advanceTimersByTimeAsync(1300)
    expect(toast()).toBeNull()
    state.eventId++
    await nextTick()
    expect(toast()).not.toBeNull()
    await vi.advanceTimersByTimeAsync(600)
    state.eventId++
    await nextTick()
    await vi.advanceTimersByTimeAsync(600)
    expect(toast()).not.toBeNull()
  })
  it('pauses dismissal on hover or focus and allows manual dismissal', async () => {
    mount()
    const close = toast()!.querySelector<HTMLButtonElement>('button')!
    close.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.advanceTimersByTimeAsync(6000)
    expect(toast()).not.toBeNull()
    close.focus()
    close.dispatchEvent(new MouseEvent('mouseleave'))
    await vi.advanceTimersByTimeAsync(6000)
    expect(toast()).not.toBeNull()
    close.click()
    await nextTick()
    await vi.advanceTimersByTimeAsync(300)
    expect(toast()).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('cancels timers on route message clearing and unmount', async () => {
    const state = mount()
    state.message = ''
    await nextTick()
    await vi.advanceTimersByTimeAsync(300)
    expect(toast()).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
    state.message = '다시 읽고 있어요.'
    await nextTick()
    await vi.advanceTimersByTimeAsync(300)
    expect(vi.getTimerCount()).toBe(1)
    app!.unmount()
    app = undefined
    expect(vi.getTimerCount()).toBe(0)
  })
})

it('keeps a visual error toast from duplicating an existing inline alert announcement', () => {
  mount(false)
  expect(toast()).not.toBeNull()
  expect(
    host.querySelector('.page-reader-announcement')?.textContent?.trim(),
  ).toBe('')
})
