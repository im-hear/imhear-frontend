<script setup lang="ts">
import GuideNote from '@/components/ui/GuideNote.vue'
import { useMarketBoard } from '@/features/stock/composables/useMarketBoard'
import { getRanking } from '@/features/stock/api/board'
import MarketOverview from '@/features/stock/components/MarketOverview.vue'
import { news } from '@/features/news/constants/sampleNews'
import AccountConnection from '@/features/portfolio/components/AccountConnection.vue'
import ModeSwitch from '@/features/accessibility/components/ModeSwitch.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import MarketBoard from '@/features/stock/components/MarketBoard.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
const { data, failed } = useMarketBoard(getRanking, 5000)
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
      </div>
      <div class="home-secondary">
        <MarketOverview />
        <MarketBoard :rows="data" :failed="failed" favorites />
      </div>
    </div>
    <MarketBoard :rows="data" :failed="failed" />
    <div>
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
