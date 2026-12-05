<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import { preferences } from '../composables/preferences'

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
    title: '내 모의자산',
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
    note: '모의투자 기록 확인하기',
  },
] as const
</script>
<template>
  <div class="page profile-page page-enter">
    <div class="page-heading">
      <h1>내 프로필</h1>
      <p>계정과 이용 환경을 한곳에서 관리해요.</p>
    </div>
    <section
      class="panel profile-overview"
      aria-labelledby="profile-account-title"
    >
      <div class="profile-identity">
        <ThreeDIcon kind="profile" :size="112" />
        <div>
          <p class="section-caption">아직 로그인하지 않았어요</p>
          <h2 id="profile-account-title">나의 투자 연습을<br />이어가세요</h2>
        </div>
      </div>
      <div class="profile-actions">
        <RouterLink to="/login" class="button button-primary"
          >로그인하기</RouterLink
        >
        <RouterLink to="/signup" class="button button-secondary"
          >회원가입</RouterLink
        >
      </div>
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
    <div class="quiet-note profile-note">
      <AppIcon name="ShieldCheck" :size="22" />
      <p>
        보기 설정은 이 기기에 저장돼요. 현재 인증 서버는 연결 전이며, 자산과
        주문 내역은 예시예요.
      </p>
    </div>
  </div>
</template>
