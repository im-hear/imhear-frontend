import { useToastStore } from '@/stores/toast'
import { authMessage } from '@/features/auth/utils/messages'
import { useAuthAnnouncement } from '@/features/auth/utils/announce'
export function useAuthFeedback() {
  const { showToast } = useToastStore()
  const announceAuth = useAuthAnnouncement()
  function authFailure(cause: unknown) {
    const message = authMessage(cause)
    showToast(message, {
      title: '다시 확인해 주세요',
      icon: 'CircleAlert',
      announce: false,
    })
    announceAuth(message)
    return message
  }
  function authSuccess(message: string, title = '완료') {
    showToast(message, { title, icon: 'Check' })
    announceAuth(message)
  }
  return { authFailure, authSuccess }
}
