import { createApp } from 'vue'
import { describe, expect, it } from 'vitest'
import App from './App.vue'

describe('application bootstrap', () => {
  it('mounts without a backend connection', () => {
    const host = document.createElement('div')
    const app = createApp(App)
    app.mount(host)
    try {
      expect(host.querySelector('main h1')?.textContent).toBe('ImHear')
    } finally {
      app.unmount()
    }
  })
})
