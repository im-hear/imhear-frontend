import { onMounted, onScopeDispose, ref, watch } from 'vue'
import {
  useAuthSession,
  type LogoutCleanup,
} from '@/features/auth/stores/session'
import { record, request } from '@/lib/http'
import { changeInbox } from '../api/notifications'

type State =
  | 'loading'
  | 'unsupported'
  | 'ios-install'
  | 'unconfigured'
  | 'denied'
  | 'on'
  | 'off'
  | 'error'
const scope = '/push/'
const path = '/api/v1/notifications/push'
async function registration() {
  const worker = await navigator.serviceWorker.getRegistration(scope)
  return worker?.scope === new URL(scope, location.origin).href
    ? worker
    : undefined
}
export const unsubscribeDevice: LogoutCleanup = async ({
  token,
  csrf,
  isCurrent,
}) => {
  if (!('serviceWorker' in navigator)) return
  const subscription = await (
    await registration()
  )?.pushManager?.getSubscription()
  if (!subscription || !isCurrent()) return
  const endpoint = subscription.endpoint
  await Promise.allSettled([
    subscription.unsubscribe(),
    csrf.then((value) => {
      if (value?.trim() && isCurrent())
        return changeInbox(token, value, 'DELETE', '/push', { endpoint })
    }),
  ])
}
function keyBytes(key: string) {
  const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/'))
  if (raw.length !== 65 || raw.charCodeAt(0) !== 4)
    throw new Error('INVALID_PUSH_KEY')
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
export function useWebPush() {
  const auth = useAuthSession()
  const state = ref<State>('loading'),
    busy = ref(false)
  let key: string | undefined
  let epoch = 0
  async function check() {
    const run = ++epoch
    key = undefined
    state.value = 'loading'
    const ios =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (
      ios &&
      !window.matchMedia('(display-mode: standalone)').matches &&
      !(navigator as Navigator & { standalone?: boolean }).standalone
    ) {
      state.value = 'ios-install'
      return
    }
    if (
      !window.isSecureContext ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      state.value = 'unsupported'
      return
    }
    if (Notification.permission === 'denied') {
      state.value = 'denied'
      return
    }
    try {
      const sub = await (await registration())?.pushManager.getSubscription()
      if (run !== epoch) return
      let result: State = 'error'
      await auth.readPrivate(
        async (token) =>
          record(
            await request(path, {
              headers: { Authorization: 'Bearer ' + token },
            }),
          ),
        (cfg) => {
          if (run !== epoch) return
          if (cfg?.enabled === false) {
            result = 'unconfigured'
            return
          }
          if (cfg?.enabled !== true || typeof cfg.publicKey !== 'string') return
          keyBytes(cfg.publicKey)
          key = cfg.publicKey
          result = 'off'
        },
      )
      if (run !== epoch) return
      if (sub && key) {
        const status = await auth.writePrivate((token, csrf) =>
          request(path + '/status', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + token,
              'X-CSRF-TOKEN': csrf,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          }),
        )
        if (typeof record(status)?.subscribed !== 'boolean')
          throw new Error('INVALID_RESPONSE')
        if (record(status)?.subscribed) result = 'on'
      }
      if (run === epoch) state.value = result
    } catch {
      if (run === epoch) state.value = 'error'
    }
  }
  async function enable() {
    if (busy.value || state.value !== 'off' || !key) return
    const run = epoch
    busy.value = true
    let created: PushSubscription | undefined
    try {
      const permission = await Notification.requestPermission()
      if (run !== epoch) return
      if (permission !== 'granted') {
        state.value = permission === 'denied' ? 'denied' : 'off'
        return
      }
      const worker = await navigator.serviceWorker.register('/push-worker.js', {
        scope,
      })
      if (!worker.active) {
        const installing = worker.installing ?? worker.waiting
        if (!installing) throw new Error('PUSH_WORKER_UNAVAILABLE')
        await new Promise<void>((resolve, reject) => {
          const finish = () => {
            clearTimeout(timeout)
            installing.removeEventListener('statechange', changed)
            if (installing.state === 'activated') resolve()
            else reject(new Error('PUSH_WORKER_UNAVAILABLE'))
          }
          const changed = () => {
            if (
              installing.state === 'activated' ||
              installing.state === 'redundant'
            )
              finish()
          }
          const timeout = setTimeout(finish, 10000)
          installing.addEventListener('statechange', changed)
          changed()
        })
      }
      const applicationServerKey = keyBytes(key)
      let sub = await worker.pushManager.getSubscription()
      const previousKey = new Uint8Array(
        sub?.options.applicationServerKey ?? new ArrayBuffer(0),
      )
      if (sub && !applicationServerKey.every((v, i) => previousKey[i] === v)) {
        await sub.unsubscribe()
        sub = null
      }
      if (run !== epoch) return
      if (!sub) {
        created = await worker.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        })
        sub = created
      }
      if (run !== epoch) {
        await created?.unsubscribe()
        return
      }
      const endpoint = sub.endpoint
      await auth.writePrivate((token, csrf) =>
        changeInbox(token, csrf, 'PUT', '/push', { endpoint }),
      )
      if (run === epoch) state.value = 'on'
    } catch {
      await created?.unsubscribe().catch(() => false)
      if (run === epoch)
        state.value = Notification.permission === 'denied' ? 'denied' : 'error'
    } finally {
      busy.value = false
    }
  }
  async function disable() {
    if (busy.value || state.value !== 'on') return
    const run = epoch
    busy.value = true
    try {
      const sub = await (await registration())?.pushManager.getSubscription()
      if (run !== epoch) return
      if (sub) {
        await auth.writePrivate((token, csrf) =>
          changeInbox(token, csrf, 'DELETE', '/push', {
            endpoint: sub.endpoint,
          }),
        )
        await sub.unsubscribe()
      }
      if (run === epoch) state.value = 'off'
    } catch {
      if (run === epoch) state.value = 'error'
    } finally {
      busy.value = false
    }
  }
  watch(
    () => auth.state.member?.id,
    () => void check(),
    { flush: 'sync' },
  )
  onMounted(check)
  onScopeDispose(() => {
    epoch++
  })
  return { state, busy, check, enable, disable }
}
