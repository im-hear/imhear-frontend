import { createApp } from 'vue'
import App from '@/App.vue'
import '@/assets/styles/main.css'
import { registerSW } from 'virtual:pwa-register'
import { pwa } from '@/stores/pwa'
import {
  createAuthSession,
  authSessionKey,
} from '@/features/auth/stores/session'
import { readEmailProof, emailProofKey } from '@/features/auth/utils/emailLink'
const proof = readEmailProof(window.location, window.history)
// 이메일 fragment를 제거한 다음 Router가 최초 주소를 읽게 한다.
void import('@/app/router/index').then(({ router }) => {
  const session = createAuthSession()
  const app = createApp(App)
    .use(router)
    .provide(authSessionKey, session)
    .provide(emailProofKey, proof)
  app.onUnmount(pwa.start(registerSW))
  app.onUnmount(() => session.dispose())
  void router.isReady().then(() => app.mount('#app'))
})
