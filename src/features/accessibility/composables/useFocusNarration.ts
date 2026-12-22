import { onBeforeUnmount, onMounted } from 'vue'

const spokenTargets =
  'a[href],button,input:not([type="hidden"]),select,textarea,summary,h1,h2,h3,h4,h5,h6,[role="button"],[role="link"],[role="switch"],[role="slider"],[role="tab"],[role="radio"]'

export function useFocusNarration(
  announce: (text: string, target: HTMLElement) => void,
  focusEnabled: () => boolean,
) {
  function focus(event: Event) {
    if (!(event.target instanceof HTMLElement)) return
    const node = event.target
    const summary = node.getAttribute('data-narration')
    if (
      summary === null &&
      !node.matches(spokenTargets) &&
      !node.matches('dialog[open][data-voice-panel]')
    )
      return
    if (summary !== null && node.closest('[data-read-exclude]')) return
    if (!focusEnabled()) return
    const dialog = node.closest('dialog[open]')
    if (dialog?.hasAttribute('data-voice-panel')) {
      if (document.querySelectorAll('dialog[open]').length !== 1) return
    } else if (
      dialog &&
      dialog.getAttribute('aria-labelledby') !== 'accessibility-help-title'
    )
      return
    if (summary !== null) {
      const text =
        summary.trim() ||
        (node.querySelector('[data-read-exclude]') ? '' : node.innerText)
      if (text.trim()) announce(text.trim().replace(/\s+/g, ' '), node)
      return
    }
    const labelled = (node.getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim()
    const labels =
      node instanceof HTMLInputElement ||
      node instanceof HTMLTextAreaElement ||
      node instanceof HTMLSelectElement
        ? Array.from(node.labels ?? [])
            .map((label) => label.textContent)
            .join(' ')
        : ''
    const groupLabel = (
      node.closest('[role="group"]')?.getAttribute('aria-labelledby') ?? ''
    )
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim()
    const name =
      labelled ||
      node.getAttribute('aria-label') ||
      labels ||
      [groupLabel, node.innerText].filter(Boolean).join(', ')
    const state =
      node.getAttribute('aria-valuetext') ||
      (node instanceof HTMLInputElement &&
      (node.type === 'radio' || node.type === 'checkbox')
        ? node.checked
          ? '선택됨'
          : '선택 안 됨'
        : node.getAttribute('aria-checked') === 'true'
          ? '켜짐'
          : node.getAttribute('aria-checked') === 'false'
            ? '꺼짐'
            : node.getAttribute('aria-pressed') === 'true'
              ? '선택됨'
              : node.getAttribute('aria-pressed') === 'false'
                ? '선택 안 됨'
                : '')
    if (name?.trim())
      announce(
        [name.trim().replace(/\s+/g, ' '), state]
          .filter(Boolean)
          .join(', ')
          .slice(0, 160),
        node,
      )
  }
  function selectionChange(event: Event) {
    if (
      event.target instanceof HTMLInputElement &&
      (event.target.type === 'radio' || event.target.type === 'checkbox')
    )
      focus(event)
  }
  onMounted(() => {
    document.addEventListener('focusin', focus)
    document.addEventListener('change', selectionChange)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('focusin', focus)
    document.removeEventListener('change', selectionChange)
  })
}
