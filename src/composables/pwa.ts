import { computed, readonly, ref, shallowRef } from 'vue'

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
  const prompt = shallowRef<InstallPrompt | null>(null)
  let update: ReturnType<RegisterPwa> | undefined
  let approved = false,
    reloadPending = false

  function start(register: RegisterPwa) {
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
      prompt.value = event as InstallPrompt
    }
    const confirm = () => {
      installed.value = true
      prompt.value = null
    }
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    window.addEventListener('beforeinstallprompt', offer)
    window.addEventListener('appinstalled', confirm)
    standalone?.addEventListener('change', syncInstalled)
    update = register({
      immediate: true,
      onNeedRefresh: () => {
        updateReady.value = true
      },
      onNeedReload: () => {
        // A different tab may activate a worker; preserve this tab's input until approved.
        if (approved) reload()
        else {
          reloadPending = true
          updateReady.value = true
        }
      },
      onOfflineReady: () => {
        offlineReady.value = true
      },
      onRegisterError: () => {
        message.value =
          '앱의 오프라인 준비를 완료하지 못했어요. 인터넷 연결 후 다시 열어주세요.'
      },
    })
    return () => {
      window.removeEventListener('online', connection)
      window.removeEventListener('offline', connection)
      window.removeEventListener('beforeinstallprompt', offer)
      window.removeEventListener('appinstalled', confirm)
      standalone?.removeEventListener('change', syncInstalled)
    }
  }

  async function install() {
    if (!prompt.value || installing.value) return
    const event = prompt.value
    prompt.value = null
    installing.value = true
    message.value = ''
    try {
      await event.prompt()
      const choice = await event.userChoice
      if (choice.outcome === 'dismissed')
        message.value =
          '설치를 취소했어요. 브라우저 메뉴에서 다시 설치할 수 있어요.'
    } catch {
      message.value =
        '설치 창을 열지 못했어요. 브라우저 메뉴의 앱 설치를 이용해주세요.'
    } finally {
      installing.value = false
    }
  }

  async function applyUpdate() {
    if (!updateReady.value || !update || updating.value || offline.value) return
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
      approved = false
      message.value =
        '업데이트를 적용하지 못했어요. 연결을 확인하고 다시 시도해주세요.'
    } finally {
      updating.value = false
    }
  }
  return {
    offline: readonly(offline),
    installed: readonly(installed),
    offlineReady: readonly(offlineReady),
    updateReady: readonly(updateReady),
    updating: readonly(updating),
    installing: readonly(installing),
    message: readonly(message),
    canInstall: computed(() => !!prompt.value && !installed.value),
    start,
    install,
    applyUpdate,
  }
}

export const pwa = createPwa()
