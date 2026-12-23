import { createApp } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import App from '@/App.vue'
import '@/assets/styles/main.css'
import { registerSW } from 'virtual:pwa-register'
import { usePwaStore } from '@/stores/pwa'
import {
  createAuthSession,
  authSessionKey,
} from '@/features/auth/stores/session'
import { readEmailProof, emailProofKey } from '@/features/auth/utils/emailLink'
// 같은 localhost 포트에서 이전 배포판을 실행했다면 개발 중에도 구버전 셸이 열릴 수 있다.
if (
  import.meta.env.DEV &&
  location.origin === 'http://localhost:5173' &&
  'serviceWorker' in navigator
) {
  const root = location.origin + '/'
  void navigator.serviceWorker
    .getRegistration(root)
    .then((registration) => {
      if (
        registration?.scope === root &&
        registration.active?.scriptURL === root + 'sw.js'
      )
        return registration.unregister()
    })
    .catch(() =>
      console.warn('개발 서버에서 이전 앱 등록을 해제하지 못했어요.'),
    )
}

const proof = readEmailProof(window.location, window.history)
// 이메일 fragment를 제거한 다음 Router가 최초 주소를 읽게 한다.
void import('@/app/router/index').then(async ({ router }) => {
  if (import.meta.env.DEV && import.meta.env.MODE === 'recording') {
    const { loadListings } = await import('@/features/stock/utils/stockCatalog')
    await loadListings().catch(() =>
      console.warn('키움 종목 목록을 불러오지 못했어요.'),
    )
  }
  const pinia = createPinia()
  const app = createApp(App).use(pinia)
  const session = createAuthSession(pinia)
  app.use(router).provide(authSessionKey, session).provide(emailProofKey, proof)
  const pwa = usePwaStore(pinia)
  app.onUnmount(pwa.start(registerSW))
  app.onUnmount(() => {
    session.dispose()
    disposePinia(pinia)
  })
  void router.isReady().then(() => app.mount('#app'))
})
