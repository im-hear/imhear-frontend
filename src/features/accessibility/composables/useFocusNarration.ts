import { onBeforeUnmount, onMounted } from 'vue'

const spokenTargets =
  'a[href],button,input:not([type="hidden"]),select,textarea,summary,h1,h2,h3,h4,h5,h6,[role="button"],[role="link"],[role="switch"],[role="slider"],[role="tab"],[role="radio"]'

function referencedLabel(node: HTMLElement) {
  return (node.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')
    .trim()
}

function actionLabel(node: HTMLElement) {
  if (!node.matches('button, a[href], [role="button"], [role="link"]'))
    return ''
  const textNodes = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (textNodes.nextNode()) {
    const text = textNodes.currentNode
    if (
      !text.textContent?.trim() ||
      text.parentElement?.closest('svg,.sr-only')
    )
      continue
    range.selectNodeContents(text)
    if (
      range.getClientRects().length &&
      text.parentElement &&
      getComputedStyle(text.parentElement).visibility === 'visible'
    )
      return ''
  }
  return (
    referencedLabel(node) ||
    node.getAttribute('aria-label')?.trim() ||
    node.title.trim()
  )
}

export function useFocusNarration(
  announce: (text: string, target: HTMLElement) => void,
  focusEnabled: () => boolean,
) {
  let hint: HTMLSpanElement | undefined
  let anchor: HTMLElement | undefined

  function hideHint() {
    hint?.remove()
    hint = undefined
    anchor = undefined
  }

  function positionHint() {
    if (!hint || !anchor?.isConnected) return hideHint()
    const bounds = anchor.getBoundingClientRect()
    const width = document.documentElement.clientWidth
    const height = document.documentElement.clientHeight
    if (bounds.bottom <= 0 || bounds.top >= height) return hideHint()
    const box = hint.getBoundingClientRect()
    const top =
      bounds.bottom + box.height + 8 <= height
        ? bounds.bottom + 8
        : bounds.top - box.height - 8
    hint.style.top = `${Math.max(4, top)}px`
    hint.style.left = `${Math.max(8, Math.min(bounds.left, width - box.width - 8))}px`
  }

  function showHint(node: HTMLElement) {
    if (!node.matches(':focus-visible')) return
    const label = actionLabel(node)
    if (!label) return
    anchor = node
    hint = document.createElement('span')
    hint.className = 'focus-action-hint'
    hint.setAttribute('aria-hidden', 'true')
    hint.textContent = label
    const container = node.closest('dialog[open]') ?? document.body
    container.append(hint)
    positionHint()
  }

  function focusHint(event: FocusEvent) {
    hideHint()
    if (event.target instanceof HTMLElement) showHint(event.target)
  }

  function dismissHint(event: KeyboardEvent) {
    if (event.key === 'Escape') hideHint()
  }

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
    const iconName = actionLabel(node)
    if (dialog?.hasAttribute('data-voice-panel')) {
      if (document.querySelectorAll('dialog[open]').length !== 1) return
    } else if (
      dialog &&
      dialog.getAttribute('aria-labelledby') !== 'accessibility-help-title' &&
      !(
        iconName &&
        node.matches(':focus-visible') &&
        !document.querySelector('dialog[open][data-voice-panel]')
      )
    )
      return
    if (summary !== null) {
      const text =
        summary.trim() ||
        (node.querySelector('[data-read-exclude]') ? '' : node.innerText)
      if (text.trim()) announce(text.trim().replace(/\s+/g, ' '), node)
      return
    }
    const labelled = referencedLabel(node)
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
      iconName ||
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
    document.addEventListener('focusin', focusHint)
    document.addEventListener('focusout', hideHint)
    document.addEventListener('keydown', dismissHint)
    window.addEventListener('resize', positionHint)
    window.addEventListener('scroll', positionHint, true)
    document.addEventListener('change', selectionChange)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('focusin', focus)
    document.removeEventListener('focusin', focusHint)
    document.removeEventListener('focusout', hideHint)
    document.removeEventListener('keydown', dismissHint)
    window.removeEventListener('resize', positionHint)
    window.removeEventListener('scroll', positionHint, true)
    hideHint()
    document.removeEventListener('change', selectionChange)
  })
}
