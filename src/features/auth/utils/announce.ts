import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { speak } from '@/features/accessibility/stores/audio'
/** 직접 만든 음성 안내는 화면읽기 사용 설정과 중복되지 않게 한다. 비밀값을 인자로 넘기지 않는다. */
export function useAuthAnnouncement() {
  const { preferences } = usePreferencesStore()
  return (message: string) => {
    if (
      preferences.mode === 'voice' &&
      preferences.focusSpeech &&
      !preferences.screenReader
    )
      speak(message)
  }
}
