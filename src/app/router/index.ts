import { createRouter, createWebHistory } from 'vue-router'
export const routes = [
  {
    path: '/',
    name: 'landing',
    component: () => import('@/views/LandingView.vue'),
    meta: { title: '듣고, 읽고, 직접 판단하는 투자', onboarding: true },
  },
  {
    path: '/home',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: '홈' },
  },
  {
    path: '/search',
    name: 'search',
    component: () => import('@/views/MarketView.vue'),
    meta: { title: '종목 검색' },
  },
  {
    path: '/watchlist',
    name: 'watchlist',
    component: () => import('@/views/MarketView.vue'),
    meta: { title: '관심 종목' },
  },
  {
    path: '/stocks/:symbol',
    name: 'stock',
    component: () => import('@/views/StockView.vue'),
    meta: { title: '종목 상세' },
  },
  {
    path: '/assets',
    name: 'assets',
    component: () => import('@/views/PortfolioView.vue'),
    meta: { title: '내 모의자산' },
  },
  {
    path: '/orders',
    name: 'orders',
    component: () => import('@/views/OrdersView.vue'),
    meta: { title: '주문·체결 내역' },
  },
  {
    path: '/order/:symbol',
    name: 'order',
    component: () => import('@/views/OrdersView.vue'),
    meta: { title: '모의주문 초안' },
  },
  {
    path: '/news',
    name: 'news',
    component: () => import('@/views/NewsView.vue'),
    meta: { title: '뉴스·공시' },
  },
  {
    path: '/news/:id',
    name: 'article',
    component: () => import('@/views/NewsView.vue'),
    meta: { title: '투자 이야기' },
  },
  {
    path: '/notifications',
    name: 'notifications',
    component: () => import('@/views/NotificationsView.vue'),
    meta: { title: '알림' },
  },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('@/views/ProfileView.vue'),
    meta: { title: '내 프로필' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { title: '보기 설정' },
  },
  {
    path: '/setup',
    redirect: '/settings',
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/AuthView.vue'),
    meta: { title: '로그인', onboarding: true },
  },
  {
    path: '/signup',
    name: 'signup',
    component: () => import('@/views/AuthView.vue'),
    meta: { title: '회원가입', onboarding: true },
  },
  {
    path: '/recover',
    name: 'recover',
    component: () => import('@/views/AuthView.vue'),
    meta: { title: '계정 복구', onboarding: true },
  },
  {
    path: '/recover/passkey',
    name: 'passkey-recovery',
    component: () => import('@/views/AuthView.vue'),
    meta: { title: '간편인증 복구', onboarding: true },
  },
  {
    path: '/auth/confirm',
    name: 'email-confirm',
    component: () => import('@/views/EmailConfirmView.vue'),
    meta: { title: '이메일 확인', onboarding: true },
  },
  {
    path: '/security',
    name: 'account-security',
    component: () => import('@/views/AccountSecurityView.vue'),
    meta: { title: '로그인·복구 관리' },
  },
  {
    path: '/agent',
    name: 'agent',
    component: () => import('@/views/AgentView.vue'),
    meta: { title: '투자 에이전트' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: '페이지를 찾을 수 없어요' },
  },
]
export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from) =>
    to.name === 'news' && from.name === 'news' ? false : { top: 0 },
})
