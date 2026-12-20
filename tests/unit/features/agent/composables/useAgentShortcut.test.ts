import { describe, expect, it } from 'vitest'
import { isAgentShortcut } from '@/features/agent/composables/useAgentShortcut'

function event(options: KeyboardEventInit = {}, target?: Element) {
  const key = new KeyboardEvent('keydown', {
    key: 'a',
    code: 'KeyA',
    cancelable: true,
    ...options,
  })
  if (target) Object.defineProperty(key, 'target', { value: target })
  return key
}
describe('single A agent shortcut', () => {
  it('accepts the physical A key and rejects composition, repeats and modified shortcuts', () => {
    expect(isAgentShortcut(event())).toBe(true)
    expect(isAgentShortcut(event({ key: 'ㅁ' }))).toBe(true)
    for (const options of [
      { key: 'b', code: 'KeyB' },
      { isComposing: true },
      { repeat: true },
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
      { shiftKey: true },
    ])
      expect(isAgentShortcut(event(options))).toBe(false)
    const cancelled = event()
    cancelled.preventDefault()
    expect(isAgentShortcut(cancelled)).toBe(false)
  })
  it('never consumes typing or keyboard-based controls', () => {
    for (const tag of ['input', 'textarea', 'select'])
      expect(isAgentShortcut(event({}, document.createElement(tag)))).toBe(
        false,
      )
    const editor = document.createElement('div')
    editor.setAttribute('contenteditable', 'true')
    const child = document.createElement('span')
    editor.append(child)
    expect(isAgentShortcut(event({}, child))).toBe(false)
    for (const role of [
      'textbox',
      'combobox',
      'searchbox',
      'slider',
      'spinbutton',
    ]) {
      const control = document.createElement('div')
      control.setAttribute('role', role)
      expect(isAgentShortcut(event({}, control))).toBe(false)
    }
  })
})
