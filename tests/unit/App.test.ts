import { createApp, nextTick } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'
import {
  authSessionKey,
  createAuthSession,
} from '@/features/auth/stores/session'
import App from '@/App.vue'
import { routes } from '@/app/router/index'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'

describe('application bootstrap', () => {
  it('changes exploration mode without changing contrast or losing the home snapshot', async () => {
    // jsdom lacks the native dialog methods; browser tests cover real modal focus.
    const restoreDialog = ['showModal', 'close'].map((method) => {
      const original = Object.getOwnPropertyDescriptor(
        HTMLDialogElement.prototype,
        method,
      )
      Object.defineProperty(HTMLDialogElement.prototype, method, {
        configurable: true,
        value(this: HTMLDialogElement) {
          if (method === 'showModal') this.setAttribute('open', '')
          else this.removeAttribute('open')
        },
      })
      return () => {
        if (original)
          Object.defineProperty(HTMLDialogElement.prototype, method, original)
        else Reflect.deleteProperty(HTMLDialogElement.prototype, method)
      }
    })
    const pinia = createPinia()
    const { preferences, updatePreferences } = usePreferencesStore(pinia)
    updatePreferences({ mode: 'large', theme: 'dark' })
    const host = document.createElement('div')
    document.body.append(host)
    const router = createRouter({ history: createMemoryHistory(), routes })
    const app = createApp(App)
    app.use(pinia)
    const session = createAuthSession(pinia)
    session.clearLocal()
    app.provide(authSessionKey, session)
    app.use(router)
    await router.push('/home')
    await router.isReady()
    app.mount(host)
    await nextTick()
    try {
      const voice = Array.from(host.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === '음성 모드',
      )
      voice?.click()
      await nextTick()
      expect(preferences.mode).toBe('voice')
      expect(preferences.theme).toBe('dark')
      expect(voice?.getAttribute('aria-pressed')).toBe('true')
      expect(host.querySelectorAll('main h1')).toHaveLength(1)
      expect(
        host.querySelector('#account-connection-title')?.textContent,
      ).toContain('내 계좌')
      expect(host.textContent).not.toContain('1,000,000')
    } finally {
      app.unmount()
      host.remove()
      updatePreferences({ mode: 'large', theme: 'default' })
      restoreDialog.forEach((restore) => restore())
      disposePinia(pinia)
    }
  })
})
