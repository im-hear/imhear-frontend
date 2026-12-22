import { createApp, h } from 'vue'
import { expect, it, vi } from 'vitest'
import { useVoiceNavigation } from '@/features/accessibility/composables/useVoiceNavigation'
import { useFocusNarration } from '@/features/accessibility/composables/useFocusNarration'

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

it('confines voice shortcuts and focus labels to an active agent panel', () => {
  const host = document.createElement('div')
  document.body.append(host)
  const back = vi.fn()
  const say = vi.fn()
  let enabled = true
  const app = createApp({
    setup() {
      useVoiceNavigation(() => enabled, back)
      useFocusNarration(say, () => enabled)
      return () =>
        h('div', [
          h('div', { class: 'app-layout' }, [
            h('button', { id: 'external' }, 'external'),
          ]),
          h('dialog', { open: true, 'data-voice-panel': '' }, [
            h('button', { 'aria-label': '닫기' }),
            h('button', { 'aria-label': '답변 듣기' }),
            h('textarea', { 'aria-label': '질문' }),
          ]),
          h('dialog', { id: 'other' }, [
            h('button', { 'aria-label': '다른 작업' }),
          ]),
        ])
    },
  })
  app.mount(host)
  const panel = host.querySelector('dialog')!
  const other = host.querySelector('#other')!
  const [close, listen] = Array.from(panel.querySelectorAll('button'))
  const input = panel.querySelector('textarea')!
  for (const node of [close!, listen!, input]) {
    Object.defineProperty(node, 'getClientRects', {
      value: () => [new DOMRect()],
    })
    node.scrollIntoView = vi.fn()
  }
  const press = (key: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  try {
    close!.focus()
    expect(say).toHaveBeenCalledWith('닫기', close)
    press('ArrowUp')
    expect(document.activeElement).toBe(close)
    press('ArrowDown')
    expect(say).toHaveBeenLastCalledWith('답변 듣기', listen)
    press('Backspace')
    expect(back).not.toHaveBeenCalled()
    press('ArrowRight')
    expect(document.activeElement).toBe(input)
    expect(press('ArrowLeft')).toBe(true)
    say.mockClear()
    other.setAttribute('open', '')
    other.querySelector('button')!.focus()
    expect(press('ArrowDown')).toBe(true)
    close!.focus()
    expect(press('ArrowDown')).toBe(true)
    other.removeAttribute('open')
    enabled = false
    listen!.focus()
    expect(press('ArrowUp')).toBe(true)
    expect(say).not.toHaveBeenCalled()
  } finally {
    app.unmount()
    host.remove()
  }
})
