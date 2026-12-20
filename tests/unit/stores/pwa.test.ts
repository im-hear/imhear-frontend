import { afterEach, expect, it, vi } from 'vitest'
import { createPwa, type RegisterPwa } from '@/stores/pwa'

let cleanup: (() => void) | undefined
afterEach(() => {
  cleanup?.()
  vi.restoreAllMocks()
})

it('tracks offline state and releases browser listeners', () => {
  const pwa = createPwa()
  cleanup = pwa.start(() => async () => {})
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  window.dispatchEvent(new Event('offline'))
  expect(pwa.offline.value).toBe(true)
  cleanup()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  window.dispatchEvent(new Event('online'))
  expect(pwa.offline.value).toBe(true)
})

it('opens the install prompt only on request and waits for installed confirmation', async () => {
  const pwa = createPwa()
  cleanup = pwa.start(() => async () => {})
  const prompt = vi.fn(async () => {})
  const event = Object.assign(
    new Event('beforeinstallprompt', { cancelable: true }),
    {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    },
  )
  window.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
  expect(pwa.canInstall.value).toBe(true)
  expect(prompt).not.toHaveBeenCalled()
  await pwa.install()
  expect(prompt).toHaveBeenCalledOnce()
  expect(pwa.installed.value).toBe(false)
  expect(pwa.canInstall.value).toBe(false)
  window.dispatchEvent(new Event('appinstalled'))
  expect(pwa.installed.value).toBe(true)
})

it('never reloads for an update until requested and allows retry after failure', async () => {
  let options!: Parameters<RegisterPwa>[0]
  const update = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(undefined)
  const pwa = createPwa()
  cleanup = pwa.start((value) => {
    options = value
    return update
  })
  options.onNeedRefresh()
  expect(pwa.updateReady.value).toBe(true)
  expect(update).not.toHaveBeenCalled()
  await pwa.applyUpdate()
  expect(pwa.message.value).toContain('업데이트')
  expect(pwa.updating.value).toBe(false)
  await pwa.applyUpdate()
  expect(update).toHaveBeenLastCalledWith(true)
})

it('keeps this page intact when another tab activates a worker', async () => {
  let options!: Parameters<RegisterPwa>[0]
  const reload = vi.fn()
  const pwa = createPwa(reload)
  cleanup = pwa.start((value) => {
    options = value
    return async () => {}
  })
  options.onNeedReload()
  expect(reload).not.toHaveBeenCalled()
  expect(pwa.updateReady.value).toBe(true)
  await pwa.applyUpdate()
  expect(reload).toHaveBeenCalledOnce()
})
