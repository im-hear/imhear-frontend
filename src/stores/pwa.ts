import { computed, getCurrentScope, onScopeDispose, ref } from 'vue'
import { defineStore } from 'pinia'

type InstallPrompt = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
export type RegisterPwa = (options: {
  immediate: boolean
  onNeedRefresh(): void
  onNeedReload(): void
  onOfflineReady(): void
  onRegisterError(error: unknown): void
}) => (reloadPage?: boolean) => Promise<void>

export function createPwa(reload = () => window.location.reload()) {
  const offline = ref(false),
    installed = ref(false),
    offlineReady = ref(false)
  const updateReady = ref(false),
    updating = ref(false),
    installing = ref(false)
  const message = ref('')
  const hasPrompt = ref(false)
  let prompt: InstallPrompt | null = null
  let update: ReturnType<RegisterPwa> | undefined
  let approved = false,
    reloadPending = false
  let generation = 0
  let release: (() => void) | undefined
  function dispose() {
    generation++
    release?.()
    release = undefined
    prompt = null
    hasPrompt.value = false
    installing.value = false
    updating.value = false
    updateReady.value = false
    offlineReady.value = false
    message.value = ''
    update = undefined
    approved = false
    reloadPending = false
  }
  if (getCurrentScope()) onScopeDispose(dispose)

  function start(register: RegisterPwa) {
    dispose()
    const current = generation
    offline.value = !navigator.onLine
    const standalone = window.matchMedia?.('(display-mode: standalone)')
    const syncInstalled = () => {
      installed.value =
        standalone?.matches === true ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    }
    syncInstalled()
    const connection = () => {
      offline.value = !navigator.onLine
    }
    const offer = (event: Event) => {
      if (!('prompt' in event) || !('userChoice' in event)) return
      event.preventDefault()
      prompt = event as InstallPrompt
      hasPrompt.value = true
    }
    const confirm = () => {
      installed.value = true
      prompt = null
      hasPrompt.value = false
    }
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    window.addEventListener('beforeinstallprompt', offer)
    window.addEventListener('appinstalled', confirm)
    standalone?.addEventListener('change', syncInstalled)
    release = () => {
      window.removeEventListener('online', connection)
      window.removeEventListener('offline', connection)
      window.removeEventListener('beforeinstallprompt', offer)
      window.removeEventListener('appinstalled', confirm)
      standalone?.removeEventListener('change', syncInstalled)
    }
    update = register({
      immediate: true,
      onNeedRefresh: () => {
        if (current !== generation) return
        updateReady.value = true
      },
      onNeedReload: () => {
        if (current !== generation) return
        // A different tab may activate a worker; preserve this tab's input until approved.
        if (approved) reload()
        else {
          reloadPending = true
          updateReady.value = true
        }
      },
      onOfflineReady: () => {
        if (current !== generation) return
        offlineReady.value = true
      },
      onRegisterError: () => {
        if (current !== generation) return
        message.value =
          '앱의 오프라인 준비를 완료하지 못했어요. 인터넷 연결 후 다시 열어주세요.'
      },
    })
    return () => {
      if (current === generation) dispose()
    }
  }

  async function install() {
    if (!prompt || installing.value) return
    const current = generation
    const event = prompt
    prompt = null
    hasPrompt.value = false
    installing.value = true
    message.value = ''
    try {
      await event.prompt()
      const choice = await event.userChoice
      if (current !== generation) return
      if (choice.outcome === 'dismissed')
        message.value =
          '설치를 취소했어요. 브라우저 메뉴에서 다시 설치할 수 있어요.'
    } catch {
      if (current !== generation) return
      message.value =
        '설치 창을 열지 못했어요. 브라우저 메뉴의 앱 설치를 이용해주세요.'
    } finally {
      if (current === generation) installing.value = false
    }
  }

  async function applyUpdate() {
    if (!updateReady.value || !update || updating.value || offline.value) return
    const current = generation
    updating.value = true
    message.value = ''
    try {
      approved = true
      if (reloadPending) {
        reload()
        return
      }
      await update(true)
    } catch {
      if (current !== generation) return
      approved = false
      message.value =
        '업데이트를 적용하지 못했어요. 연결을 확인하고 다시 시도해주세요.'
    } finally {
      if (current === generation) updating.value = false
    }
  }
  return {
    offline,
    installed,
    offlineReady,
    updateReady,
    updating,
    installing,
    message,
    hasPrompt,
    canInstall: computed(() => hasPrompt.value && !installed.value),
    start,
    install,
    applyUpdate,
    dispose,
  }
}

export const usePwaStore = defineStore('pwa', () => createPwa())
