<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { authMessage } from '@/features/auth/utils/messages'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import { unsubscribeDevice } from '@/features/notifications/composables/useWebPush'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
const { preferences } = usePreferencesStore()

const auth = useAuthSession()
const member = computed(() => auth.state.member)
const error = ref(''),
  busy = ref(false),
  logoutFailed = ref(false)
onMounted(async () => {
  try {
    await auth.restore()
    await auth.loadMember()
  } catch (cause) {
    error.value = authMessage(cause)
  }
})
async function logout() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  logoutFailed.value = false
  try {
    await unsubscribeDevice(auth).catch(() => undefined)
    await auth.logout()
  } catch (cause) {
    logoutFailed.value = true
    error.value = authMessage(cause)
  } finally {
    busy.value = false
  }
}
const viewingSummary = computed(
  () =>
    `${preferences.mode === 'voice' ? '음성 모드' : '큰 글씨 모드'} · 글자 ${Math.round(preferences.fontScale * 100)}%`,
)
const themeLabel = computed(
  () =>
    ({ default: '기본 화면', light: '밝은 고대비', dark: '어두운 고대비' })[
      preferences.theme
    ],
)
const investmentLinks = [
  {
    to: '/assets',
    icon: 'Wallet',
    title: '내 자산',
    note: '자산과 보유 종목 살펴보기',
  },
  {
    to: '/watchlist',
    icon: 'Star',
    title: '관심 종목',
    note: '관심 있는 종목 모아보기',
  },
  {
    to: '/orders',
    icon: 'ChartNoAxesCombined',
    title: '주문·체결 내역',
    note: '오늘의 체결 수량과 주문 잔량 확인하기',
  },
] as const
</script>
<template>
  <div class="page profile-page page-enter">
    <div class="page-heading">
      <h1>내 프로필</h1>
    </div>
    <section
      class="panel profile-overview"
      aria-labelledby="profile-account-title"
    >
      <div
        class="profile-identity"
        :class="{ 'signed-in': member }"
        tabindex="0"
        :data-narration="
          member
            ? member.displayName + '님, 로그인 중입니다.'
            : '아직 로그인하지 않았어요. 로그인하고 내 계좌를 확인하세요.'
        "
      >
        <ThreeDIcon kind="profile" :size="112" />
        <div>
          <p class="section-caption" role="status">
            {{ member ? '로그인 중' : '아직 로그인하지 않았어요' }}
          </p>
          <h2 id="profile-account-title">
            <template v-if="member">{{ member.displayName }}님</template
            ><template v-else>로그인하고<br />내 계좌를 확인하세요</template>
          </h2>
          <p v-if="member" class="account-email" data-read-exclude>
            <AppIcon name="Mail" :size="18" />
            <span>{{ member.email }}</span>
          </p>
        </div>
      </div>
      <p v-if="error" class="error-text" role="alert">{{ error }}</p>
      <div v-if="!member" class="profile-actions">
        <RouterLink to="/login" class="button button-primary"
          >로그인하기</RouterLink
        >
        <RouterLink to="/signup" class="button button-secondary"
          >회원가입</RouterLink
        >
      </div>
      <RouterLink v-if="member" to="/security" class="profile-row">
        <span class="profile-row-icon"
          ><ThreeDIcon kind="passkey" :size="32"
        /></span>
        <strong>로그인·복구 관리</strong>
        <AppIcon name="ChevronRight" :size="20" />
      </RouterLink>
      <button
        v-if="member || logoutFailed"
        class="button button-secondary full-width"
        :aria-busy="busy"
        :disabled="busy"
        @click="logout"
      >
        {{
          busy
            ? '로그아웃하고 있어요'
            : logoutFailed
              ? '로그아웃 다시 시도'
              : '로그아웃'
        }}
      </button>
    </section>
    <section
      class="panel profile-links"
      aria-labelledby="profile-investment-title"
    >
      <h2 id="profile-investment-title">내 투자</h2>
      <RouterLink
        v-for="item in investmentLinks"
        :key="item.to"
        :to="item.to"
        class="profile-row"
      >
        <span class="profile-row-icon"><AppIcon :name="item.icon" /></span>
        <span class="profile-row-copy"
          ><strong>{{ item.title }}</strong
          ><span>{{ item.note }}</span></span
        >
        <AppIcon name="ChevronRight" :size="20" />
      </RouterLink>
    </section>
    <section
      class="panel profile-links"
      aria-labelledby="profile-preferences-title"
    >
      <h2 id="profile-preferences-title">나에게 맞는 이용 환경</h2>
      <RouterLink to="/settings" class="profile-row">
        <span class="profile-row-icon"
          ><AppIcon name="SlidersHorizontal"
        /></span>
        <span class="profile-row-copy"
          ><strong>보기 설정</strong
          ><span>{{ viewingSummary }}<br />{{ themeLabel }}</span></span
        >
        <AppIcon name="ChevronRight" :size="20" />
      </RouterLink>
      <RouterLink to="/notifications" class="profile-row">
        <span class="profile-row-icon"><AppIcon name="Bell" /></span>
        <span class="profile-row-copy"
          ><strong>알림</strong><span>가격 변동·주문 결과 안내</span></span
        >
        <AppIcon name="ChevronRight" :size="20" />
      </RouterLink>
    </section>
  </div>
</template>
<style scoped>
.signed-in {
  margin-bottom: 1.25rem;
  gap: clamp(12px, 3vw, 24px);
}
.signed-in .section-caption {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-weight: 600;
  font-size: 0.875rem;
}
.signed-in .section-caption::before {
  content: '';
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: #16a36b;
}
.account-email {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  margin-top: 0.35rem;
  color: var(--muted);
  font-size: 0.95rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.account-email svg {
  flex: none;
  align-self: flex-start;
  margin-top: calc(0.75em - 9px);
}
@media (max-width: 520px) {
  .signed-in .three-d {
    max-width: 21vw;
    max-height: 21vw;
  }
}
</style>
