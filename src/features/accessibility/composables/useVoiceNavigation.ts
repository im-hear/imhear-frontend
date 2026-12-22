import { onBeforeUnmount, onMounted } from 'vue'
import { usesNativeNavigation } from '@/utils/keyboardContext'

export function useVoiceNavigation(enabled: () => boolean, back: () => void) {
  function keydown(event: KeyboardEvent) {
    if (
      !enabled() ||
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229 ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey ||
      usesNativeNavigation(event.target)
    )
      return
    const dialogs = document.querySelectorAll('dialog[open]')
    const panel = dialogs.item(0)
    if (
      panel &&
      (dialogs.length > 1 ||
        !panel.hasAttribute('data-voice-panel') ||
        !(event.target instanceof Node) ||
        !panel.contains(event.target))
    )
      return
    if (event.key === 'Backspace') {
      if (panel) return
      if (event.repeat) return
      event.preventDefault()
      back()
      return
    }
    const direction =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? -1
          : 0
    if (!direction) return
    const controls =
      ':is(a[href], button, input, select, textarea, summary, [tabindex])'
    const nodes = Array.from(
      panel
        ? panel.querySelectorAll<HTMLElement>(controls)
        : document.querySelectorAll<HTMLElement>(
            ':is(.app-header, .app-layout) ' + controls,
          ),
    ).filter(
      (node) =>
        node.tabIndex >= 0 &&
        !node.matches(':disabled,[aria-disabled="true"],[type="hidden"]') &&
        !node.closest(
          '[hidden],[inert],[aria-hidden="true"],[data-read-exclude]',
        ) &&
        node.getClientRects().length > 0 &&
        getComputedStyle(node).visibility !== 'hidden',
    )
    const current = document.activeElement
    const index = nodes.indexOf(current as HTMLElement)
    const next =
      index >= 0
        ? nodes[index + direction]
        : current
          ? (direction === 1 ? nodes : nodes.toReversed()).find((node) =>
              Boolean(
                current.compareDocumentPosition(node) &
                (direction === 1
                  ? Node.DOCUMENT_POSITION_FOLLOWING
                  : Node.DOCUMENT_POSITION_PRECEDING),
              ),
            )
          : direction === 1
            ? nodes[0]
            : nodes.at(-1)
    event.preventDefault()
    next?.focus({ preventScroll: true })
    next?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'instant',
    })
  }
  onMounted(() => document.addEventListener('keydown', keydown))
  onBeforeUnmount(() => document.removeEventListener('keydown', keydown))
}
