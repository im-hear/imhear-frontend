import { readonly, shallowRef } from 'vue'

export type ToastIcon =
  | 'Volume2'
  | 'AudioLines'
  | 'Check'
  | 'Star'
  | 'Settings'
  | 'Bell'
  | 'CircleAlert'
const notice = shallowRef({
  message: '',
  announce: true,
  title: '알림',
  icon: 'Check' as ToastIcon,
  eventId: 0,
})
const trigger = shallowRef<HTMLElement | null>(null)
export const toastNotice = readonly(notice)
export const toastTrigger = readonly(trigger)

export function showToast(
  message: string,
  options: {
    announce?: boolean
    title?: string
    icon?: ToastIcon
    trigger?: HTMLElement | null
  } = {},
) {
  trigger.value =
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
export function clearToast() {
  notice.value = { ...notice.value, message: '' }
  trigger.value = null
}
