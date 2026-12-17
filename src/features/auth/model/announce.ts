import { preferences } from '../../../composables/preferences'
import { speak } from '../../../composables/audio'
/** 직접 만든 음성 안내는 화면읽기 사용 설정과 중복되지 않게 한다. 비밀값을 인자로 넘기지 않는다. */
export function announceAuth(message: string) {
  if (
    preferences.mode === 'voice' &&
    preferences.focusSpeech &&
    !preferences.screenReader
  )
    speak(message)
}
