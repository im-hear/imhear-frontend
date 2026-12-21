import { onScopeDispose, shallowRef } from 'vue'
import { defineStore } from 'pinia'

export type ToastIcon =
  | 'Volume2'
  | 'AudioLines'
  | 'Check'
  | 'Star'
  | 'Settings'
  | 'Bell'
  | 'CircleAlert'
export type ToastOptions = {
  announce?: boolean
  title?: string
  icon?: ToastIcon
  trigger?: HTMLElement | null
}
export const useToastStore = defineStore('toast', () => {
  const notice = shallowRef({
    message: '',
    announce: true,
    title: '알림',
    icon: 'Check' as ToastIcon,
    eventId: 0,
  })
  // Focus targets belong to the browser runtime, not serialized application state.
  let trigger: HTMLElement | null = null

  function showToast(message: string, options: ToastOptions = {}) {
    trigger =
      options.trigger === undefined
        ? typeof document !== 'undefined' &&
          document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
        : options.trigger
    notice.value = {
      message,
      announce: options.announce ?? true,
      title: options.title ?? '알림',
      icon: options.icon ?? 'Check',
      eventId: notice.value.eventId + 1,
    }
  }
  function clearToast() {
    notice.value = { ...notice.value, message: '' }
    trigger = null
  }
  onScopeDispose(clearToast)
  return { notice, showToast, clearToast, getTrigger: () => trigger }
})
