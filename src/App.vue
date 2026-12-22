<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onScopeDispose,
  provide,
  ref,
  watch,
  watchEffect,
} from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import BrandMark from '@/components/common/BrandMark.vue'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import {
  pageReadMessage,
  pageReadEvent,
  speechMode,
  speak,
  speakNavigationLabel,
  stopAudio,
  bindAudioNotifications,
} from '@/features/accessibility/stores/audio'
import AccessibilityHelp from '@/features/accessibility/components/AccessibilityHelp.vue'
import AudioStopButton from '@/features/accessibility/components/AudioStopButton.vue'
import PageReaderButton from '@/features/accessibility/components/PageReaderButton.vue'
import AppToast from '@/components/common/AppToast.vue'
import PwaStatus from '@/components/layout/PwaStatus.vue'
import { useToastStore } from '@/stores/toast'
import { useNotificationsStore } from '@/features/notifications/stores/notifications'
import { openAccessibilityHelpKey } from '@/features/accessibility/constants/help'
import { useFocusNarration } from '@/features/accessibility/composables/useFocusNarration'
import { useVoiceNavigation } from '@/features/accessibility/composables/useVoiceNavigation'
import {
  useAgentShortcut,
  requestAgentVoice,
} from '@/features/agent/composables/useAgentShortcut'
const { preferences, updatePreferences } = usePreferencesStore()
const toastStore = useToastStore()
const inbox = useNotificationsStore()
function refreshInbox() {
  if (document.visibilityState === 'visible' && inbox.authenticated)
    void inbox.refresh()
}
const inboxTimer = window.setInterval(refreshInbox, 15000)
document.addEventListener('visibilitychange', refreshInbox)
onScopeDispose(() => {
  window.clearInterval(inboxTimer)
  document.removeEventListener('visibilitychange', refreshInbox)
})
const { notice: toast } = storeToRefs(toastStore)
const { showToast, clearToast, getTrigger } = toastStore
onScopeDispose(bindAudioNotifications(showToast))
const route = useRoute()
const router = useRouter()
const helpOpen = ref(false)
const AgentPanel = defineAsyncComponent(() => import('@/views/AgentPanel.vue'))
const panelOpen = ref(false)
function openPanel() {
  stopAudio()
  panelOpen.value = true
}
watch(
  () => route.fullPath,
  () => {
    panelOpen.value = false
  },
)
const canUseAgentKey = computed(
  () =>
    preferences.mode === 'voice' &&
    preferences.agentShortcut &&
    !preferences.screenReader,
)
function agentAvailable() {
  return preferences.mode === 'voice' && !document.querySelector('dialog[open]')
}
function activateAgent() {
  if (!agentAvailable()) return
  if (route.name === 'agent') requestAgentVoice()
  else void router.push('/agent?voice=1')
}
const agentShortcut = useAgentShortcut(
  activateAgent,
  () => agentAvailable() && canUseAgentKey.value,
  () =>
    agentAvailable() &&
    preferences.tripleTap &&
    !preferences.screenReader &&
    route.name !== 'agent',
)
useVoiceNavigation(
  () =>
    preferences.mode === 'voice' &&
    !preferences.screenReader &&
    !document.querySelector('dialog[open]'),
  () => {
    const previous = router.options.history.state.back
    if (
      typeof previous === 'string' &&
      previous.startsWith('/') &&
      !previous.startsWith('//')
    )
      router.back()
    else {
      showToast('이전 페이지가 없어요.', { title: '페이지 이동' })
      if (preferences.focusSpeech) speak('이전 페이지가 없어요.')
    }
  },
)
watch(
  [pageReadMessage, pageReadEvent],
  ([message]) => {
    if (message)
      showToast(message, {
        title: '화면 읽기',
        icon: 'Volume2',
        trigger: document.querySelector<HTMLButtonElement>(
          '.page-reader-button',
        ),
      })
    else if (toast.value.title === '화면 읽기') clearToast()
  },
  { flush: 'sync' },
)
const voiceContext = computed(
  () => route.name === 'landing' || preferences.mode === 'voice',
)
const focusSpeech = computed(
  () =>
    voiceContext.value && preferences.focusSpeech && !preferences.screenReader,
)
useFocusNarration(
  (text, target) => {
    if (target.closest('[data-preserve-reading]')) speakNavigationLabel(text)
    else speak(text)
  },
  () => focusSpeech.value && speechMode.value !== 'page',
)
function openHelp() {
  helpOpen.value = true
}
provide(openAccessibilityHelpKey, openHelp)
function restoreToastFocus() {
  const target = helpOpen.value
    ? document.querySelector<HTMLElement>('dialog[open] h2')
    : getTrigger()?.isConnected
      ? getTrigger()
      : document.querySelector<HTMLElement>('main h1')
  target?.focus({ preventScroll: true })
}
watch(
  () => preferences.mode,
  async (mode) => {
    stopAudio()
    showToast(
      mode === 'voice'
        ? '음성 모드로 변경했어요.'
        : '큰 글씨 모드로 변경했어요.',
      { title: '이용 모드', icon: 'AudioLines' },
    )
    if (mode === 'voice' && !preferences.voiceHelpSeen) {
      await nextTick()
      if (!document.querySelector('dialog[open]')) {
        updatePreferences({ voiceHelpSeen: true })
        openHelp()
      }
    }
  },
  { flush: 'sync' },
)
const navigation = [
  { to: '/home', label: '홈', icon: 'House' },
  { to: '/watchlist', label: '관심', icon: 'Star' },
  { to: '/orders', label: '주문·체결 내역', icon: 'ListChecks' },
  { to: '/assets', label: '자산', icon: 'Wallet' },
  { to: '/settings', label: '설정', icon: 'Settings' },
] as const
watchEffect(() => {
  document.documentElement.dataset.mode = preferences.mode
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
  async (_path, previousPath) => {
    const inPlaceNews =
      route.name === 'news' && previousPath?.split(/[?#]/)[0] === '/news'
    agentShortcut.reset()
    stopAudio()
    pageReadMessage.value = ''
    if (toast.value.title !== '이용 모드') clearToast()
    document.title = `${String(route.meta.title ?? 'ImHear')} · ImHear`
    // Filtering stops old narration but keeps focus on the invoking control.
    if (inPlaceNews) return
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
  <header class="app-header">
    <div class="brand-tools">
      <RouterLink to="/home" class="brand" aria-label="ImHear 홈"
        ><BrandMark lockup :size="34"
      /></RouterLink>
    </div>
    <nav class="header-actions" aria-label="상단 메뉴">
      <div class="header-links">
        <RouterLink
          to="/profile"
          class="icon-button header-action"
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
          class="icon-button header-action notification-link"
          :aria-label="
            inbox.unreadCount
              ? '알림, 읽지 않은 알림 ' + inbox.unreadCount + '개'
              : '알림'
          "
          ><AppIcon name="Bell" /><span aria-hidden="true">알림</span
          ><b
            v-if="inbox.unreadCount"
            class="notification-count"
            aria-hidden="true"
            >{{ inbox.unreadCount > 99 ? '99+' : inbox.unreadCount }}</b
          ></RouterLink
        >
      </div>
      <PageReaderButton />
      <AudioStopButton icon-only caption="소리 중지" />
    </nav>
  </header>
  <div
    class="app-layout"
    :class="{ 'app-layout--onboarding': route.meta.onboarding }"
  >
    <aside v-if="!route.meta.onboarding" class="desktop-sidebar">
      <p class="sidebar-label">나의 투자</p>
      <nav aria-label="주 메뉴">
        <RouterLink v-for="item in navigation" :key="item.to" :to="item.to"
          ><AppIcon :name="item.icon" />{{ item.label }}</RouterLink
        ><RouterLink to="/news"
          ><AppIcon name="Newspaper" />뉴스·공시</RouterLink
        ><RouterLink to="/agent"><AppIcon name="Bot" />에이전트</RouterLink>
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
      <PwaStatus />
      <RouterView />
      <button
        v-if="!route.meta.onboarding && route.name !== 'agent'"
        type="button"
        class="agent-fab"
        aria-label="투자 에이전트"
        aria-haspopup="dialog"
        :aria-expanded="panelOpen"
        :aria-keyshortcuts="canUseAgentKey ? 'A' : undefined"
        @click="openPanel"
      >
        <ThreeDIcon kind="agent" :size="48" />
      </button>
      <AgentPanel
        v-if="panelOpen"
        :voice="preferences.mode === 'voice'"
        @close="panelOpen = false"
      />
    </main>
    <nav
      v-if="!route.meta.onboarding"
      class="bottom-nav"
      aria-label="하단 메뉴"
    >
      <RouterLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        :aria-label="item.to === '/orders' ? item.label : undefined"
      >
        <AppIcon :name="item.icon" :size="23" />
        <span v-if="item.to === '/orders'">주문<span>·</span>체결</span>
        <span v-else>{{ item.label }}</span>
      </RouterLink>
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
<style scoped>
.notification-link {
  position: relative;
}
.notification-count {
  position: absolute;
  top: 0;
  right: 0;
  min-width: 18px;
  padding: 2px 4px;
  border-radius: 1rem;
  background: #b7193e;
  color: white;
  font-size: 12px;
  font-weight: 700;
  line-height: 14px;
  box-shadow: 0 0 0 2px var(--surface);
}
</style>
