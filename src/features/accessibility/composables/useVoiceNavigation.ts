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
    if (event.key === 'Backspace') {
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
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.app-layout a[href],.app-layout button,.app-layout input,.app-layout select,.app-layout textarea,.app-layout summary,.app-layout [tabindex]',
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
