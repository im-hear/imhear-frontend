import { showToast } from '@/stores/toast'
import { authMessage } from '@/features/auth/utils/messages'
import { announceAuth } from '@/features/auth/utils/announce'
export function authFailure(cause: unknown) {
  const message = authMessage(cause)
  showToast(message, {
    title: '다시 확인해 주세요',
    icon: 'CircleAlert',
    announce: false,
  })
  announceAuth(message)
  return message
}
export function authSuccess(message: string, title = '완료') {
  showToast(message, { title, icon: 'Check' })
  announceAuth(message)
}
