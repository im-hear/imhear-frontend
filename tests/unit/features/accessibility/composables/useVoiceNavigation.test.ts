import { createApp, h } from 'vue'
import { expect, it, vi } from 'vitest'
import { useVoiceNavigation } from '@/features/accessibility/composables/useVoiceNavigation'

it('keeps the full-width header and content in DOM order without entering unrelated controls', () => {
  const rect = new DOMRect(0, 0, 20, 20)
  const visible = vi
    .spyOn(HTMLElement.prototype, 'getClientRects')
    .mockReturnValue(Object.assign([rect], { item: () => rect }))
  const scroll = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollIntoView',
  )
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    setup() {
      useVoiceNavigation(() => true, vi.fn())
      return () =>
        h('div', [
          h('button', { id: 'unrelated' }, 'outside'),
          h('header', { class: 'app-header' }, [
            h('a', { id: 'brand', href: '/home' }, 'home'),
            h('a', { id: 'profile', href: '/profile' }, 'profile'),
          ]),
          h('div', { class: 'app-layout' }, [
            h('button', { id: 'disabled', disabled: true }, 'disabled'),
            h('button', { id: 'main-action' }, 'content'),
            h('input', { id: 'email', type: 'email' }),
          ]),
        ])
    },
  })
  app.mount(host)
  const focus = (id: string) =>
    host.querySelector<HTMLElement>(`#${id}`)!.focus()
  const arrow = (key: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  try {
    focus('brand')
    arrow('ArrowDown')
    expect(document.activeElement?.id).toBe('profile')
    arrow('ArrowDown')
    expect(document.activeElement?.id).toBe('main-action')
    arrow('ArrowUp')
    expect(document.activeElement?.id).toBe('profile')
    arrow('ArrowUp')
    expect(document.activeElement?.id).toBe('brand')
    arrow('ArrowUp')
    expect(document.activeElement?.id).toBe('brand')
    focus('email')
    arrow('ArrowUp')
    expect(document.activeElement?.id).toBe('email')
  } finally {
    app.unmount()
    host.remove()
    visible.mockRestore()
    if (scroll)
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scroll)
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  }
})
