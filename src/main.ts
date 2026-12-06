import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import './style.css'

const app = createApp(App).use(router)
// 초기 화면이 준비된 뒤 조작을 허용해, 늦은 제목 초점이 사용자 탐색을 덮지 않게 한다.
void router.isReady().then(() => app.mount('#app'))
