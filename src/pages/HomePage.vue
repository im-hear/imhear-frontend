<script setup lang="ts">
import { ref } from 'vue'
import { stocks, news } from '../domain/market'
import ModeSwitch from '../components/ModeSwitch.vue'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import StockList from '../components/StockList.vue'
import AppIcon from '../components/AppIcon.vue'
const category = ref('인기 종목')
</script>
<template>
  <div class="home-page page-enter">
    <div class="mobile-mode"><ModeSwitch /></div>
    <div class="home-grid">
      <div class="home-primary">
        <section class="panel account-panel" aria-labelledby="account-title">
          <div class="section-heading">
            <h1 id="account-title">모의투자 계좌</h1>
            <span class="badge">예시 자산</span>
          </div>
          <ThreeDIcon class="account-art" kind="wallet" :size="112" />
          <p class="muted">총 모의자산</p>
          <p class="account-balance numeric">1,000,000<span>원</span></p>
          <p class="account-change">투자 연습의 첫걸음, 차근차근 시작해요</p>
          <dl class="balance-breakdown">
            <div>
              <dt>모의 현금</dt>
              <dd class="numeric">927,700원</dd>
            </div>
            <div>
              <dt>보유 종목 평가액</dt>
              <dd class="numeric">72,300원</dd>
            </div>
          </dl>
          <div class="button-row">
            <RouterLink to="/assets" class="button button-secondary"
              >자산 보기</RouterLink
            ><RouterLink to="/orders" class="button button-secondary"
              >주문·체결</RouterLink
            >
          </div>
          <p class="fine-print account-note">
            실제 거래가 아닌 예시 자산이에요.
          </p>
        </section>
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
            <h2 id="recent-title">최근 본 종목</h2>
            <RouterLink to="/search" class="subtle-link"
              >전체 <AppIcon name="ChevronRight" :size="17"
            /></RouterLink>
          </div>
          <p class="section-caption">예시 시세 · 12월 1일 10:30 KST</p>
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
          <div class="filter-tabs" role="group" aria-label="종목 목록 기준">
            <button
              v-for="item in ['인기 종목', '상승 종목', '하락 종목']"
              :key="item"
              :aria-pressed="category === item"
              @click="category = item"
            >
              {{ item }}
            </button>
          </div>
          <p class="section-caption">화면 예시 · 실시간 순위가 아니에요</p>
          <StockList
            :items="
              category === '인기 종목'
                ? stocks
                : stocks.filter(
                    (s) =>
                      s.direction ===
                      (category === '상승 종목' ? 'up' : 'down'),
                  )
            "
            ranked
          />
        </section>
      </div>
      <div class="home-secondary">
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
          <p class="fine-print">시장 지수도 디자인용 예시예요.</p>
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
        <section class="quiet-note">
          <AppIcon name="CircleHelp" :size="20" />
          <p>
            ImHear는 모의투자 서비스예요.<br />실제 자금이나 계좌를 연결하지
            않아요.
          </p>
        </section>
      </div>
    </div>
  </div>
</template>
