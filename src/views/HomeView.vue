<script setup lang="ts">
import { useMarketBoard } from '@/features/stock/composables/useMarketBoard'
import { getRanking } from '@/features/stock/api/board'
import MarketOverview from '@/features/stock/components/MarketOverview.vue'
import MarketBreadth from '@/features/stock/components/MarketBreadth.vue'
import HomeDocuments from '@/features/news/components/HomeDocuments.vue'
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
        <MarketBreadth v-if="data?.length && !failed" :rows="data" />
      </div>
      <div class="home-secondary">
        <MarketOverview />
        <MarketBoard :rows="data" :failed="failed" favorites />
      </div>
    </div>
    <MarketBoard :rows="data" :failed="failed" />
    <div>
      <HomeDocuments />
      <section
        class="practice-note"
        tabindex="0"
        data-narration
        aria-labelledby="practice-title"
        aria-describedby="practice-description"
      >
        <div>
          <h2 id="practice-title">모의투자 안내</h2>
          <p id="practice-description">실제 자금이나 계좌를 연결하지 않아요.</p>
        </div>
        <ThreeDIcon kind="wallet" :size="88" />
      </section>
    </div>
  </div>
</template>

<style scoped>
.practice-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1rem;
  padding: 1rem clamp(16px, 4vw, 28px);
  border-radius: 20px;
  background:
    radial-gradient(
      circle at 92% 110%,
      #5289ff17 0 88px,
      #5289ff0a 89px 121px,
      transparent 122px
    ),
    linear-gradient(110deg, var(--surface), var(--blue-soft));
  border: 1px solid var(--line);
  word-break: keep-all;
  overflow-wrap: anywhere;
}
.practice-note h2 {
  color: var(--focus);
  font-size: 1.25rem;
  line-height: 1.4;
  margin: 0;
}
.practice-note p {
  text-wrap: balance;
  margin: 0.35rem 0 0;
  color: var(--ink);
  line-height: 1.55;
}
.practice-note .three-d {
  max-width: 19vw;
  max-height: 19vw;
}
@media (width < 480px) {
  html[data-large-text='true'] .practice-note {
    flex-direction: column-reverse;
    align-items: flex-start;
  }
}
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
