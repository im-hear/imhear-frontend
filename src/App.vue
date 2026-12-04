<script setup lang="ts">
import { nextTick, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from './components/AppIcon.vue'
import ThreeDIcon from './components/ThreeDIcon.vue'
import { preferences } from './composables/preferences'
import { speak, stopAudio } from './composables/audio'
const route = useRoute()
const navigation = [
  { to: '/home', label: '홈', icon: 'House' },
  { to: '/watchlist', label: '관심', icon: 'Star' },
  { to: '/assets', label: '자산', icon: 'Wallet' },
  { to: '/settings', label: '설정', icon: 'Settings' },
] as const
watchEffect(() => {
  document.documentElement.dataset.theme = preferences.theme
  document.documentElement.dataset.largeText = String(
    preferences.fontScale >= 1.5,
  )
  document.documentElement.style.setProperty(
    '--font-scale',
    String(preferences.fontScale),
  )
})
watch(
  () => route.fullPath,
  async () => {
    stopAudio()
    document.title = `${String(route.meta.title ?? 'ImHear')} · ImHear`
    await nextTick()
    const heading = document.querySelector<HTMLElement>('main h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus({ preventScroll: true })
    if (
      preferences.speech &&
      heading?.textContent &&
      !document.querySelector('dialog[open]')
    )
      speak(heading.textContent)
  },
  { immediate: true, flush: 'post' },
)
</script>
<template>
  <a class="skip-link" href="#main-content">본문 바로가기</a>
  <div
    class="app-layout"
    :class="{ 'app-layout--onboarding': route.meta.onboarding }"
  >
    <header class="app-header">
      <RouterLink to="/home" class="brand" aria-label="ImHear 홈"
        ><span class="brand-symbol"
          ><AppIcon name="AudioLines" :size="23" /></span
        >ImHear</RouterLink
      >
      <div class="header-actions">
        <span class="demo-label">미리보기</span
        ><RouterLink to="/search" class="icon-button" aria-label="종목 검색"
          ><AppIcon name="Search" /></RouterLink
        ><RouterLink to="/notifications" class="icon-button" aria-label="알림"
          ><AppIcon name="Bell"
        /></RouterLink>
      </div>
    </header>
    <aside v-if="!route.meta.onboarding" class="desktop-sidebar">
      <p class="sidebar-label">나의 투자</p>
      <nav aria-label="주 메뉴">
        <RouterLink v-for="item in navigation" :key="item.to" :to="item.to"
          ><AppIcon :name="item.icon" />{{ item.label }}</RouterLink
        ><RouterLink to="/news"
          ><AppIcon name="Newspaper" />뉴스·공시</RouterLink
        ><RouterLink to="/agent"><AppIcon name="Mic" />투자 도우미</RouterLink>
      </nav>
      <div class="sidebar-bottom">
        <ThreeDIcon kind="shield" :size="76" /><strong
          >나에게 맞는 투자 연습</strong
        >
        <p>직접 살펴보고,<br />차근차근 익혀보세요.</p>
        <RouterLink to="/settings" class="text-button"
          >보기 설정 <AppIcon name="ChevronRight" :size="16"
        /></RouterLink>
      </div>
    </aside>
    <main
      id="main-content"
      class="main-content"
      tabindex="-1"
      :aria-describedby="
        preferences.mode === 'voice' ? 'voice-mode-guide' : undefined
      "
    >
      <p
        v-if="preferences.mode === 'voice'"
        id="voice-mode-guide"
        class="sr-only"
      >
        음성 모드예요. 휴대폰 화면 읽기 기능으로 좌우 탐색하고 두 번 탭해 실행할
        수 있어요. 종목은 가격과 기준 시각을 함께 안내해요.
      </p>
      <RouterView />
    </main>
    <RouterLink
      v-if="!route.meta.onboarding && route.name !== 'agent'"
      to="/agent?voice=1"
      class="agent-fab"
      aria-label="투자 도우미"
      ><span class="fab-icon"><AppIcon name="AudioLines" :size="24" /></span
      ><span class="fab-full-label" aria-hidden="true">투자 도우미</span
      ><span class="fab-short-label" aria-hidden="true"
        >도우미</span
      ></RouterLink
    >
    <nav
      v-if="!route.meta.onboarding"
      class="bottom-nav"
      aria-label="하단 메뉴"
    >
      <RouterLink v-for="item in navigation" :key="item.to" :to="item.to"
        ><AppIcon :name="item.icon" :size="23" /><span>{{
          item.label
        }}</span></RouterLink
      >
      <span
        v-if="route.name === 'agent'"
        class="agent-nav-current"
        aria-current="page"
        ><AppIcon name="AudioLines" :size="23" /><span>도우미</span></span
      >
    </nav>
  </div>
</template>
