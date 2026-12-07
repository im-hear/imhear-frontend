<script setup lang="ts">
import { stocks, news } from '../domain/market'
import AccountConnection from '../components/AccountConnection.vue'
import ModeSwitch from '../components/ModeSwitch.vue'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import StockList from '../components/StockList.vue'
import AppIcon from '../components/AppIcon.vue'
import { preferences } from '../composables/preferences'
</script>
<template>
  <div class="home-page page-enter">
    <div class="mobile-mode"><ModeSwitch /></div>
    <section v-if="preferences.mode === 'voice'" class="voice-home-start">
      <h1>홈</h1>
      <nav class="voice-home-actions" aria-label="홈 바로가기">
        <RouterLink to="/agent?voice=1" class="button button-primary"
          ><AppIcon name="Mic" />투자 에이전트 시작</RouterLink
        >
        <RouterLink to="/search" class="button button-secondary"
          >종목 찾기</RouterLink
        >
        <RouterLink to="/news" class="button button-secondary"
          >뉴스·공시</RouterLink
        >
      </nav>
    </section>
    <div class="home-grid">
      <div class="home-primary">
        <AccountConnection
          :heading="preferences.mode === 'voice' ? 'h2' : 'h1'"
        />
        <RouterLink
          v-if="preferences.mode !== 'voice'"
          to="/agent"
          class="agent-promo"
          ><div>
            <span class="agent-title">나의 투자 에이전트</span
            ><strong>궁금한 종목,<br />편하게 물어보세요</strong
            ><span class="agent-promo-link"
              >대화 시작하기 <AppIcon name="ArrowUpRight" :size="18"
            /></span>
          </div>
          <ThreeDIcon kind="agent" :size="128"
        /></RouterLink>
        <section
          v-if="preferences.mode !== 'voice'"
          class="panel"
          aria-labelledby="recent-title"
        >
          <div class="section-heading">
            <h2 id="recent-title">주요 종목</h2>
            <RouterLink to="/search" class="subtle-link"
              >전체 <AppIcon name="ChevronRight" :size="17"
            /></RouterLink>
          </div>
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
          <StockList :items="stocks" />
        </section>
      </div>
      <div v-if="preferences.mode !== 'voice'" class="home-secondary">
        <section class="panel market-overview" aria-labelledby="overview-title">
          <div class="section-heading">
            <h2 id="overview-title">시장 한눈에</h2>
            <span class="badge">예시</span>
          </div>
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
            <RouterLink to="/news" class="subtle-link"
              >더 보기 <AppIcon name="ChevronRight" :size="17"
            /></RouterLink>
          </div>
          <RouterLink
            v-for="item in news"
            :key="item.id"
            :to="`/news/${item.id}`"
            class="article-row"
            ><div>
              <span class="section-caption">{{ item.category }} · 예시</span>
              <h3>{{ item.title }}</h3>
              <span class="section-caption">{{ item.minutes }}</span>
            </div>
            <span class="article-illustration"
              ><ThreeDIcon kind="news" :size="68" /></span
          ></RouterLink>
        </section>
      </div>
    </div>
  </div>
</template>
