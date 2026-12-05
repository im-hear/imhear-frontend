<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { findStock, sampleCandles } from '../domain/market'
import type { QuoteState } from '../domain/market'
import { formatWon, formatTime } from '../domain/finance'
import { watched, toggleWatch } from '../composables/watchlist'
import { speak, stopAudio, stopAudioWithFeedback } from '../composables/audio'
import { quoteNarration } from '../domain/quote'
import AppIcon from '../components/AppIcon.vue'
import PriceChart from '../components/PriceChart.vue'
const route = useRoute()
const router = useRouter()
const stock = computed(() => findStock(String(route.params.symbol)))
const candles = computed(() => (stock.value ? sampleCandles(stock.value) : []))
const period = ref('1일')
function selectPeriod(value: string) {
  period.value = value
  stopAudio()
}
const tab = ref('차트')
const state = computed<QuoteState>(() => {
  const value = route.query.state
  return value === 'stale' ||
    value === 'error' ||
    value === 'loading' ||
    value === 'unavailable'
    ? value
    : 'sample'
})
function readQuote() {
  const s = stock.value
  if (s)
    speak(quoteNarration(s, state.value), {
      title: '현재가 읽기',
      message: `${s.name}의 시세와 기준 시각을 읽고 있어요.`,
    })
}
</script>
<template>
  <div v-if="stock" class="page stock-page page-enter">
    <RouterLink to="/search" class="back-link"
      ><AppIcon name="ArrowLeft" :size="20" />종목 목록</RouterLink
    >
    <section class="panel stock-summary">
      <div class="section-heading">
        <div class="stock-title">
          <span
            class="company-mark"
            :style="{ backgroundColor: stock.color }"
            aria-hidden="true"
            >{{ stock.initial }}</span
          >
          <div>
            <h1>{{ stock.name }}</h1>
            <span class="section-caption"
              >{{ stock.symbol }} · {{ stock.market }}</span
            >
          </div>
        </div>
        <button
          class="icon-button watch-button"
          :class="{ selected: watched.includes(stock.symbol) }"
          :aria-label="`${stock.name} 관심 종목 ${watched.includes(stock.symbol) ? '해제' : '추가'}`"
          :aria-pressed="watched.includes(stock.symbol)"
          @click="toggleWatch(stock.symbol)"
        >
          <AppIcon name="Star" />
        </button>
      </div>
      <div
        v-if="state === 'loading' || state === 'unavailable'"
        class="quote-loading"
        role="status"
      >
        {{
          state === 'loading'
            ? '시세를 확인하고 있어요…'
            : '확인할 수 있는 시세가 없어요'
        }}
      </div>
      <template v-else
        ><p class="stock-price numeric">{{ formatWon(stock.price) }}</p>
        <p :class="`price-${stock.direction}`" class="stock-change">
          전일 대비 {{ stock.direction === 'up' ? '상승 +' : '하락 '
          }}{{ formatWon(stock.change) }} ({{
            stock.direction === 'up' ? '+' : ''
          }}{{ stock.changeRate }}%)
        </p>
        <p class="section-caption">
          <span class="status-dot" />예시 시세 · 12월 1일
          {{ formatTime(stock.asOf) }}
        </p></template
      >
      <div class="quote-actions">
        <button class="text-button" @click="readQuote">
          <AppIcon name="Volume2" :size="19" />현재가 읽기</button
        ><button class="text-button" @click="stopAudioWithFeedback">
          소리 중지
        </button>
      </div>
    </section>
    <section v-if="state !== 'sample'" class="status-notice" role="status">
      <AppIcon name="CircleAlert" />
      <div>
        <h2>
          {{
            state === 'stale'
              ? '시세 업데이트가 지연되고 있어요'
              : state === 'loading'
                ? '시세 확인 중이에요'
                : state === 'unavailable'
                  ? '아직 수신한 시세가 없어요'
                  : '시세를 불러오지 못했어요'
          }}
        </h2>
        <p>
          {{
            state === 'unavailable' || state === 'loading'
              ? '아직 표시할 최신 시세를 확인하지 못했어요.'
              : '마지막 예시 기준 10:30 KST.'
          }}
          최신 시세를 확인하기 전에는 모의주문을 진행할 수 없어요.
        </p>
        <button class="text-button" @click="router.replace({ query: {} })">
          예시 시세 다시 보기 <AppIcon name="ArrowRight" :size="17" />
        </button>
      </div>
    </section>
    <section class="panel chart-panel">
      <div class="underline-tabs" role="group" aria-label="종목 정보">
        <button
          v-for="item in ['차트', '종목 정보', '뉴스·공시']"
          :key="item"
          :aria-pressed="tab === item"
          @click="tab = item"
        >
          {{ item }}
        </button>
      </div>
      <template v-if="tab === '차트'"
        ><div
          class="filter-tabs period-tabs"
          role="group"
          aria-label="조회 기간"
        >
          <button
            v-for="item in ['1일', '1주', '3개월']"
            :key="item"
            :aria-pressed="period === item"
            @click="selectPeriod(item)"
          >
            {{ item }}
          </button>
        </div>
        <PriceChart
          v-if="
            period === '1일' && state !== 'loading' && state !== 'unavailable'
          "
          :key="stock.symbol"
          :stock="stock"
          :candles="candles"
        />
        <div v-else class="empty-state">
          <AppIcon name="ChartNoAxesCombined" :size="42" />
          <h2>
            {{
              state === 'loading'
                ? '차트를 준비하고 있어요'
                : `${period} 차트는 연결을 준비하고 있어요`
            }}
          </h2>
          <p>
            확인되지 않은 이력으로 경향을 만들지 않아요.<br />1일 예시 차트를
            먼저 살펴보세요.
          </p>
          <button class="text-button" @click="period = '1일'">
            1일 차트 보기
          </button>
        </div></template
      >
      <dl v-else-if="tab === '종목 정보'" class="detail-list">
        <div>
          <dt>종목 코드</dt>
          <dd>{{ stock.symbol }}</dd>
        </div>
        <div>
          <dt>시장·업종</dt>
          <dd>{{ stock.market }}</dd>
        </div>
        <div>
          <dt>데이터 출처</dt>
          <dd>ImHear UI 예시</dd>
        </div>
        <div>
          <dt>현재 상태</dt>
          <dd>실시간 API 미연결</dd>
        </div>
      </dl>
      <div v-else class="empty-state">
        <p>실제 뉴스·공시 연결을 준비하고 있어요.</p>
        <RouterLink to="/news" class="text-button"
          >교육용 이야기 둘러보기 <AppIcon name="ArrowRight" :size="18"
        /></RouterLink>
      </div>
    </section>
    <section class="order-entry panel">
      <div>
        <strong>직접 확인하고 연습해요</strong>
        <p>예시 시세로 주문 초안까지만 살펴볼 수 있어요.</p>
      </div>
      <div class="button-row">
        <RouterLink
          v-if="state === 'sample'"
          :to="`/order/${stock.symbol}?side=sell`"
          class="button button-secondary"
          >모의 매도</RouterLink
        ><button v-else class="button button-secondary" disabled>
          모의 매도</button
        ><RouterLink
          v-if="state === 'sample'"
          :to="`/order/${stock.symbol}?side=buy`"
          class="button button-primary"
          >모의 매수</RouterLink
        ><button v-else class="button button-primary" disabled>
          시세 확인 필요
        </button>
      </div>
    </section>
  </div>
  <div v-else class="page empty-state">
    <h1>종목을 찾을 수 없어요</h1>
    <p>종목 코드를 확인해주세요.</p>
    <RouterLink to="/search" class="button button-primary"
      >종목 검색</RouterLink
    >
  </div>
</template>
