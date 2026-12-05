<script setup lang="ts">
import { computed, nextTick, provide, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from './components/AppIcon.vue'
import ThreeDIcon from './components/ThreeDIcon.vue'
import BrandMark from './components/BrandMark.vue'
import { preferences } from './composables/preferences'
import {
  pageReadMessage,
  pageReadEvent,
  speechMode,
  speak,
  stopAudio,
} from './composables/audio'
import AccessibilityHelp from './components/AccessibilityHelp.vue'
import AudioStopButton from './components/AudioStopButton.vue'
import PageReaderButton from './components/PageReaderButton.vue'
import AppToast from './components/AppToast.vue'
import { openAccessibilityHelpKey } from './composables/accessibilityHelp'
import { useAssistedNavigation } from './composables/assistedNavigation'
const route = useRoute()
const helpOpen = ref(false)
const toast = ref({
  message: '',
  eventId: 0,
  title: '화면 읽기',
  icon: 'Volume2' as 'Volume2' | 'AudioLines',
})
let toastTrigger: HTMLElement | null = null
function notify(
  message: string,
  title: string,
  icon: 'Volume2' | 'AudioLines',
  trigger: HTMLElement | null,
) {
  toastTrigger = trigger
  toast.value = { message, title, icon, eventId: toast.value.eventId + 1 }
}
watch(
  [pageReadMessage, pageReadEvent],
  ([message]) => {
    if (message)
      notify(
        message,
        '화면 읽기',
        'Volume2',
        document.querySelector('.page-reader-button'),
      )
    else if (toast.value.title === '화면 읽기') toast.value.message = ''
  },
  { flush: 'sync' },
)
let guideShown = false
const voiceContext = computed(
  () => route.name === 'landing' || preferences.mode === 'voice',
)
const assisted = computed(
  () =>
    voiceContext.value &&
    preferences.assistedNavigation &&
    !preferences.screenReader,
)
const focusSpeech = computed(
  () =>
    voiceContext.value && preferences.focusSpeech && !preferences.screenReader,
)
const assist = useAssistedNavigation(
  () => assisted.value,
  (text) => {
    if (focusSpeech.value && speechMode.value !== 'page') speak(text)
  },
  () => focusSpeech.value && speechMode.value !== 'page',
)
function openHelp() {
  guideShown = true
  helpOpen.value = true
}
provide(openAccessibilityHelpKey, openHelp)
function restoreToastFocus() {
  const target = helpOpen.value
    ? document.querySelector<HTMLElement>('dialog[open] h2')
    : toastTrigger?.isConnected
      ? toastTrigger
      : document.querySelector<HTMLElement>('main h1')
  target?.focus({ preventScroll: true })
}
watch(
  () => preferences.mode,
  async (mode) => {
    stopAudio()
    notify(
      mode === 'voice'
        ? '음성 모드로 변경했어요. 조작 방법을 안내해드릴게요.'
        : '큰 글씨 모드로 변경했어요.',
      '이용 모드',
      'AudioLines',
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
    )
    if (mode === 'voice') {
      await nextTick()
      if (!document.querySelector('dialog[open]')) openHelp()
    }
  },
  { flush: 'sync' },
)
watch(
  [() => route.fullPath, () => route.name, () => preferences.mode],
  async () => {
    await nextTick()
    if (
      voiceContext.value &&
      preferences.autoHelp &&
      !guideShown &&
      route.query.voice !== '1' &&
      !document.querySelector('dialog[open]')
    )
      openHelp()
  },
  { immediate: true, flush: 'post' },
)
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
    pageReadMessage.value = ''
    document.title = `${String(route.meta.title ?? 'ImHear')} · ImHear`
    await nextTick()
    const heading = document.querySelector<HTMLElement>('main h1')
    heading?.setAttribute('tabindex', '-1')
    if (!helpOpen.value && !document.querySelector('dialog[open]'))
      heading?.focus({ preventScroll: true })
    if (
      preferences.speech &&
      !focusSpeech.value &&
      !preferences.screenReader &&
      !helpOpen.value &&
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
      <div class="brand-tools">
        <RouterLink to="/home" class="brand" aria-label="ImHear 홈"
          ><BrandMark lockup :size="34"
        /></RouterLink>
      </div>
      <nav class="header-actions" aria-label="상단 메뉴">
        <RouterLink
          to="/profile"
          class="icon-button header-action header-profile"
          aria-label="내 프로필"
          ><AppIcon name="UserRound" :size="23" /><span aria-hidden="true"
            >프로필</span
          ></RouterLink
        ><RouterLink
          to="/search"
          class="icon-button header-action"
          aria-label="종목 검색"
          ><AppIcon name="Search" /><span aria-hidden="true"
            >검색</span
          ></RouterLink
        ><RouterLink
          to="/notifications"
          class="icon-button header-action"
          aria-label="알림"
          ><AppIcon name="Bell" /><span aria-hidden="true"
            >알림</span
          ></RouterLink
        >
        <PageReaderButton />
        <AudioStopButton icon-only caption="소리중지" />
      </nav>
    </header>
    <aside v-if="!route.meta.onboarding" class="desktop-sidebar">
      <p class="sidebar-label">나의 투자</p>
      <nav aria-label="주 메뉴">
        <RouterLink v-for="item in navigation" :key="item.to" :to="item.to"
          ><AppIcon :name="item.icon" />{{ item.label }}</RouterLink
        ><RouterLink to="/news"
          ><AppIcon name="Newspaper" />뉴스·공시</RouterLink
        ><RouterLink to="/agent"
          ><AppIcon name="Bot" />투자 에이전트</RouterLink
        >
      </nav>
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
        음성 모드예요. 웹은 Tab과 Shift+Tab으로 이동하고 Enter로 선택해요.
        모바일 화면읽기는 좌우 스와이프와 두 번 탭으로 이용해요. 자세한 방법은
        조작 도움말에서 확인할 수 있어요.
      </p>
      <section
        v-if="assisted"
        class="assist-navigation"
        role="region"
        aria-label="스와이프 탐색 영역"
        data-assist-controls
        @pointerdown="assist.down"
        @pointermove="assist.motion"
        @pointerup="assist.up"
        @pointercancel="assist.cancel"
      >
        <p>
          이 영역을 좌우로 스와이프하거나, 이전·다음 버튼으로 이동해요. 웹에서는
          위·아래 방향키도 사용할 수 있어요.
        </p>
        <div>
          <button
            type="button"
            class="button button-secondary"
            @click="assist.move(-1)"
          >
            이전 항목</button
          ><button
            type="button"
            class="button button-secondary"
            @click="assist.move(1)"
          >
            다음 항목
          </button>
        </div>
      </section>
      <RouterView />
    </main>
    <RouterLink
      v-if="!route.meta.onboarding && route.name !== 'agent'"
      to="/agent?voice=1"
      class="agent-fab"
      aria-label="투자 에이전트"
      ><span class="fab-icon"><ThreeDIcon kind="agent" :size="48" /></span
      ><span class="fab-full-label" aria-hidden="true"
        >투자 에이전트</span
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
    </nav>
    <div id="app-toast-root" data-read-exclude />
    <AccessibilityHelp
      v-if="helpOpen"
      :landing="route.name === 'landing'"
      @close="helpOpen = false"
      ><div id="help-toast-root" data-read-exclude
    /></AccessibilityHelp>
    <Teleport defer :to="helpOpen ? '#help-toast-root' : '#app-toast-root'">
      <AppToast v-bind="toast" @dismiss="restoreToastFocus" />
    </Teleport>
  </div>
</template>
