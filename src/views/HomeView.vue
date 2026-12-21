<script setup lang="ts">
import GuideNote from '@/components/ui/GuideNote.vue'
import { stocks } from '@/features/stock/utils/stockCatalog'
import { news } from '@/features/news/constants/sampleNews'
import AccountConnection from '@/features/portfolio/components/AccountConnection.vue'
import ModeSwitch from '@/features/accessibility/components/ModeSwitch.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import StockList from '@/features/stock/components/StockList.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
</script>
<template>
  <div class="home-page page-enter">
    <div class="mobile-mode"><ModeSwitch /></div>
    <div class="home-grid">
      <div class="home-primary">
        <AccountConnection heading="h1" />
        <RouterLink to="/agent" class="agent-promo"
          ><div>
            <span class="agent-title">나의 투자 에이전트</span
            ><strong>궁금한 종목,<br />편하게 물어보세요</strong
            ><span class="agent-promo-link"
              >대화 시작하기 <AppIcon name="ArrowUpRight" :size="18"
            /></span>
          </div>
          <ThreeDIcon kind="agent" :size="128"
        /></RouterLink>
        <section class="panel" aria-labelledby="recent-title">
          <div class="section-heading">
            <h2 id="recent-title">주요 종목</h2>
            <RouterLink
              to="/search"
              class="button button-secondary button-small"
              >전체 종목 <AppIcon name="ChevronRight" :size="17"
            /></RouterLink>
          </div>
          <p class="section-caption">종목마다 시세 기준 시각이 달라요.</p>
          <StockList :items="stocks.slice(0, 2)" />
        </section>
        <section class="panel market-panel" aria-labelledby="market-title">
          <div class="section-heading">
            <h2 id="market-title">지금 살펴볼 종목</h2>
            <RouterLink
              to="/search"
              class="icon-button"
              aria-label="모든 종목 검색"
              ><AppIcon name="Search"
            /></RouterLink>
          </div>
          <p class="section-caption">
            국내 종목 목록이에요. 인기순이나 등락률순은 아니에요.
          </p>
          <StockList :items="stocks" />
        </section>
      </div>
      <div class="home-secondary">
        <section class="panel market-overview" aria-labelledby="overview-title">
          <div class="section-heading">
            <h2 id="overview-title">시장 한눈에</h2>
            <span class="badge">예시</span>
          </div>
          <p class="section-caption">
            아래 지수는 화면을 설명하기 위한 예시예요.
          </p>
          <div class="index-row">
            <div>
              <span>코스피</span><strong class="numeric">2,482.29</strong
              ><span class="price-up">상승 +0.84%</span>
            </div>
            <svg viewBox="0 0 130 50" aria-hidden="true">
              <path
                d="M2 42 13 35 24 37 34 22 44 27 55 16 64 21 74 13 87 19 97 8 110 14 127 4"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
              />
            </svg>
          </div>
          <div class="index-row">
            <div>
              <span>코스닥</span><strong class="numeric">735.41</strong
              ><span class="price-down">하락 -0.32%</span>
            </div>
            <svg viewBox="0 0 130 50" aria-hidden="true" class="blue-line">
              <path
                d="M2 10 12 19 23 12 35 25 46 18 56 33 68 27 80 36 95 29 110 40 127 35"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
              />
            </svg>
          </div>
        </section>
        <section class="panel news-panel" aria-labelledby="news-title">
          <div class="section-heading">
            <h2 id="news-title">투자 이야기</h2>
            <RouterLink to="/news" class="button button-secondary button-small"
              >뉴스 더 보기 <AppIcon name="ChevronRight" :size="17"
            /></RouterLink>
          </div>
          <RouterLink
            v-for="item in news"
            :key="item.id"
            :to="`/news/${item.id}`"
            class="article-row"
            ><div>
              <span class="section-caption"
                >{{ item.category }} · 교육용 예시</span
              >
              <h3>{{ item.title }}</h3>
              <span class="section-caption">{{ item.minutes }}</span>
            </div>
            <span class="article-illustration"
              ><ThreeDIcon kind="news" :size="68" /></span
          ></RouterLink>
        </section>
        <GuideNote icon="Wallet" title="모의투자 안내"
          >실제 자금이나 계좌를 연결하지 않아요.</GuideNote
        >
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Keep the develop home controls while settings retain the new selection style. */
.home-page :deep(.mode-voice-choice > button:not(.mode-help-button)) {
  display: block;
  transition: background 180ms ease;
}
.home-page :deep(.mode-voice-choice > button[aria-pressed='true']) {
  background: var(--surface);
  color: var(--ink);
  border-color: transparent;
  box-shadow: 0 2px 5px rgb(20 37 61 / 9%);
}
:global(:root[data-theme='light'])
  .home-page
  :deep(.mode-voice-choice > button[aria-pressed='true']),
:global(:root[data-theme='dark'])
  .home-page
  :deep(.mode-voice-choice > button[aria-pressed='true']) {
  border-color: var(--control-line);
  box-shadow: 0 2px 5px rgb(20 37 61 / 9%);
}
.home-page :deep(.choice-check) {
  display: none;
}
</style>
