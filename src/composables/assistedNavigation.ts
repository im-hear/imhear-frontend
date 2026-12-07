import { onBeforeUnmount, onMounted } from 'vue'

const interactive =
  'a[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex]'
const nativeKeys =
  'input,textarea,select,summary,[contenteditable]:not([contenteditable="false"]),[role="slider"],[role="radio"],[role="tab"],[role="listbox"],[role="menu"],svg'
const spokenTargets =
  'a[href],button,input:not([type="hidden"]),select,textarea,summary,h1,h2,h3,h4,h5,h6,[role="button"],[role="link"],[role="switch"],[role="slider"],[role="tab"],[role="radio"]'

export function useAssistedNavigation(
  enabled: () => boolean,
  announce: (text: string) => void,
  focusEnabled: () => boolean,
) {
  let lastFocus: HTMLElement | null = null
  let touch: { id: number; x: number; y: number; time: number } | undefined
  function active() {
    return enabled() && !document.querySelector('dialog[open]')
  }
  function targets() {
    return Array.from(
      document.querySelectorAll<HTMLElement>(`.app-layout :is(${interactive})`),
    ).filter(
      (node) =>
        node.tabIndex >= 0 &&
        !node.matches(':disabled,[aria-disabled="true"]') &&
        !node.closest('[inert],[aria-hidden="true"],[data-assist-controls]') &&
        node.getClientRects().length > 0 &&
        getComputedStyle(node).visibility !== 'hidden',
    )
  }
  function move(direction: 1 | -1) {
    if (!active()) return
    const nodes = targets()
    const current = nodes.indexOf(document.activeElement as HTMLElement)
    const index = current < 0 ? nodes.indexOf(lastFocus!) : current
    const next =
      index < 0 ? (direction === 1 ? 0 : nodes.length - 1) : index + direction
    if (next < 0 || next >= nodes.length) {
      announce(
        direction === 1
          ? '마지막 조작 항목이에요. Tab 키로 계속 이동할 수 있어요.'
          : '첫 번째 조작 항목이에요.',
      )
      return
    }
    nodes[next]!.focus({ preventScroll: true })
    nodes[next]!.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'instant',
    })
  }
  function focus(event: Event) {
    if (!(event.target instanceof HTMLElement)) return
    const node = event.target
    if (!node.matches(spokenTargets)) return
    if (!node.closest('[data-assist-controls]')) lastFocus = node
    if (!focusEnabled()) return
    const dialog = node.closest('dialog[open]')
    if (
      dialog &&
      dialog.getAttribute('aria-labelledby') !== 'accessibility-help-title'
    )
      return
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
      )
  }
  function selectionChange(event: Event) {
    if (
      event.target instanceof HTMLInputElement &&
      (event.target.type === 'radio' || event.target.type === 'checkbox')
    )
      focus(event)
  }
  function keydown(event: KeyboardEvent) {
    if (
      !active() ||
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229 ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey
    )
      return
    if (event.target instanceof Element && event.target.closest(nativeKeys))
      return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    move(event.key === 'ArrowDown' ? 1 : -1)
  }
  function down(event: PointerEvent) {
    if (
      !active() ||
      event.pointerType !== 'touch' ||
      !event.isPrimary ||
      (event.target instanceof Element &&
        event.target.closest(
          'a[href],button,input,select,textarea,summary,[contenteditable]:not([contenteditable="false"]),[tabindex]:not([tabindex="-1"])',
        )) ||
      event.clientX < 24 ||
      event.clientX > innerWidth - 24
    ) {
      touch = undefined
      return
    }
    touch = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    }
  }
  function cancel() {
    touch = undefined
  }
  function motion(event: PointerEvent) {
    if (touch && Math.abs(event.clientY - touch.y) > 24) cancel()
  }
  function up(event: PointerEvent) {
    const start = touch
    cancel()
    if (
      !active() ||
      !start ||
      start.id !== event.pointerId ||
      event.timeStamp - start.time > 900
    )
      return
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y
    if (Math.abs(dx) < 64 || Math.abs(dy) > 24) return
    move(dx > 0 ? 1 : -1)
  }
  onMounted(() => {
    document.addEventListener('keydown', keydown)
    document.addEventListener('focusin', focus)
    document.addEventListener('change', selectionChange)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', keydown)
    document.removeEventListener('focusin', focus)
    document.removeEventListener('change', selectionChange)
    cancel()
  })
  return { move, down, motion, up, cancel }
}
