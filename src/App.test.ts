import { createApp, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'
import App from './App.vue'
import { routes } from './router'
import { preferences, updatePreferences } from './composables/preferences'

describe('application bootstrap', () => {
  it('changes exploration mode without changing contrast or losing the home snapshot', async () => {
    updatePreferences({ mode: 'large', theme: 'dark' })
    const host = document.createElement('div')
    document.body.append(host)
    const router = createRouter({ history: createMemoryHistory(), routes })
    const app = createApp(App)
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
      expect(host.textContent).toContain('1,000,000')
      expect(host.textContent).toContain('예시 자산')
    } finally {
      app.unmount()
      host.remove()
      updatePreferences({ mode: 'large', theme: 'default' })
    }
  })
})
