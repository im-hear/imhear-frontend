import { afterEach, expect, it, vi } from 'vitest'
import { createPinia, disposePinia } from 'pinia'
import { createPwa, usePwaStore, type RegisterPwa } from '@/stores/pwa'

let cleanup: (() => void) | undefined
const roots: ReturnType<typeof createPinia>[] = []
afterEach(() => {
  cleanup?.()
  roots.splice(0).forEach(disposePinia)
  vi.restoreAllMocks()
})

it('registers independent serializable state and discards callbacks after disposal', () => {
  const firstPinia = createPinia(),
    secondPinia = createPinia()
  roots.push(firstPinia, secondPinia)
  const first = usePwaStore(firstPinia),
    second = usePwaStore(secondPinia)
  let firstOptions!: Parameters<RegisterPwa>[0],
    secondOptions!: Parameters<RegisterPwa>[0]
  first.start((options) => {
    firstOptions = options
    return async () => {}
  })
  second.start((options) => {
    secondOptions = options
    return async () => {}
  })
  const event = Object.assign(
    new Event('beforeinstallprompt', { cancelable: true }),
    {
      prompt: vi.fn(async () => {}),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    },
  )
  window.dispatchEvent(event)
  expect(first.canInstall).toBe(true)
  expect(firstPinia.state.value.pwa).not.toHaveProperty('prompt')
  expect(JSON.stringify(firstPinia.state.value)).not.toContain('userChoice')
  first.dispose()
  firstOptions.onNeedRefresh()
  firstOptions.onRegisterError(new Error('late'))
  expect(first.updateReady).toBe(false)
  expect(first.message).toBe('')
  secondOptions.onNeedRefresh()
  expect(second.updateReady).toBe(true)
  expect(first.updateReady).toBe(false)
})

it('restarts listeners once and prevents an old cleanup from stopping the new registration', () => {
  const pwa = createPwa()
  let old!: Parameters<RegisterPwa>[0], current!: Parameters<RegisterPwa>[0]
  const oldCleanup = pwa.start((options) => {
    old = options
    return async () => {}
  })
  cleanup = pwa.start((options) => {
    current = options
    return async () => {}
  })
  oldCleanup()
  old.onNeedRefresh()
  expect(pwa.updateReady.value).toBe(false)
  current.onNeedRefresh()
  expect(pwa.updateReady.value).toBe(true)
  const event = Object.assign(
    new Event('beforeinstallprompt', { cancelable: true }),
    {
      prompt: vi.fn(async () => {}),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    },
  )
  const prevent = vi.spyOn(event, 'preventDefault')
  window.dispatchEvent(event)
  expect(prevent).toHaveBeenCalledOnce()
})

it('ignores an install rejection arriving after its app has been disposed', async () => {
  const pinia = createPinia()
  roots.push(pinia)
  const pwa = usePwaStore(pinia)
  pwa.start(() => async () => {})
  let reject!: (reason: Error) => void
  const pending = new Promise<void>((_resolve, no) => {
    reject = no
  })
  window.dispatchEvent(
    Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => pending,
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    }),
  )
  const installing = pwa.install()
  pwa.dispose()
  reject(new Error('late'))
  await installing
  expect(pwa.installing).toBe(false)
  expect(pwa.message).toBe('')
})

it('requires a fresh update offer after a previous registration is stopped', async () => {
  const pwa = createPwa()
  let first!: Parameters<RegisterPwa>[0]
  const stop = pwa.start((options) => {
    first = options
    return async () => {}
  })
  first.onNeedRefresh()
  first.onOfflineReady()
  first.onRegisterError(new Error('old'))
  stop()
  const update = vi.fn(async () => {})
  cleanup = pwa.start(() => update)
  expect(pwa.updateReady.value).toBe(false)
  expect(pwa.offlineReady.value).toBe(false)
  expect(pwa.message.value).toBe('')
  await pwa.applyUpdate()
  expect(update).not.toHaveBeenCalled()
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
