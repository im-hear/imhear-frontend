import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createTripleTap } from '@/utils/tripleTap'
import { isInputTarget } from '@/utils/keyboardContext'

export const agentVoiceRequest = ref(0)
export function requestAgentVoice() {
  agentVoiceRequest.value++
}

export function isAgentShortcut(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    event.shiftKey
  )
    return false
  if (event.code !== 'KeyA' && event.key.toLowerCase() !== 'a') return false
  return !isInputTarget(event.target)
}

export function useAgentShortcut(
  activate: () => void,
  keyboardEnabled: () => boolean,
  touchEnabled: () => boolean,
) {
  const gesture = createTripleTap(activate, touchEnabled)
  function keydown(event: KeyboardEvent) {
    if (!keyboardEnabled() || !isAgentShortcut(event)) return
    event.preventDefault()
    activate()
  }
  onMounted(() => {
    document.addEventListener('keydown', keydown)
    document.addEventListener('pointerdown', gesture.down)
    document.addEventListener('pointermove', gesture.move)
    document.addEventListener('pointerup', gesture.up)
    document.addEventListener('pointercancel', gesture.cancel)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', keydown)
    document.removeEventListener('pointerdown', gesture.down)
    document.removeEventListener('pointermove', gesture.move)
    document.removeEventListener('pointerup', gesture.up)
    document.removeEventListener('pointercancel', gesture.cancel)
    gesture.clear()
  })
  return { reset: gesture.clear }
}
