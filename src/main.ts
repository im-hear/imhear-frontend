import { createApp } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import App from '@/App.vue'
import '@/assets/styles/main.css'
import { registerSW } from 'virtual:pwa-register'
import { usePwaStore } from '@/stores/pwa'
import { stopAudio } from '@/features/accessibility/stores/audio'
import {
  createAuthSession,
  authSessionKey,
} from '@/features/auth/stores/session'
import { readEmailProof, emailProofKey } from '@/features/auth/utils/emailLink'
const proof = readEmailProof(window.location, window.history)
// 이메일 fragment를 제거한 다음 Router가 최초 주소를 읽게 한다.
void import('@/app/router/index').then(({ router }) => {
  const pinia = createPinia()
  const app = createApp(App).use(pinia)
  const session = createAuthSession(pinia)
  app.use(router).provide(authSessionKey, session).provide(emailProofKey, proof)
  const pwa = usePwaStore(pinia)
  app.onUnmount(pwa.start(registerSW))
  app.onUnmount(() => {
    stopAudio()
    session.dispose()
    disposePinia(pinia)
  })
  void router.isReady().then(() => app.mount('#app'))
})
