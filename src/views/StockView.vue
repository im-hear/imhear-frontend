<script setup lang="ts">
import RefreshIcon from '@/components/ui/RefreshIcon.vue'
import GuideNote from '@/components/ui/GuideNote.vue'

import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import { useRoute } from 'vue-router'
import { findStock } from '@/features/stock/utils/stockCatalog'
import StockLogo from '@/features/stock/components/StockLogo.vue'
import { formatWon, formatTime } from '@/utils/format'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'
import { storeToRefs } from 'pinia'
import {
  speak,
  stopAudio,
  stopAudioWithFeedback,
  playTone,
  enableLiveSound,
  liveSoundArmed,
} from '@/features/accessibility/stores/audio'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { useToastStore } from '@/stores/toast'
import PeriodChart from '@/features/stock/components/PeriodChart.vue'
import { intervals, type Interval } from '@/features/stock/utils/periodChart'
import {
  historyTrend,
  chartTrend,
  livePriceChange,
} from '@/features/stock/utils/chartTrend'
import { useStockMarket } from '@/features/stock/composables/useStockMarket'
import {
  compactMarketQuoteNarration,
  describeChange,
} from '@/features/stock/utils/quote'
import AppIcon from '@/components/ui/AppIcon.vue'
import PriceChart from '@/features/stock/components/PriceChart.vue'
import DocumentTabs from '@/features/news/components/DocumentTabs.vue'
import DocumentFeed from '@/features/news/components/DocumentFeed.vue'
import type { DocumentKind } from '@/features/news/api/documents.api'
const { preferences, updatePreferences } = usePreferencesStore()
const watchlistStore = useWatchlistStore()
const { watched } = storeToRefs(watchlistStore)
const { toggleWatch } = watchlistStore
const { showToast } = useToastStore()

const route = useRoute()
const symbol = computed(() => String(route.params.symbol))
const stock = computed(
  () =>
    findStock(symbol.value) ?? {
      symbol: symbol.value,
      name: `종목 ${symbol.value}`,
      initial: 'KRX',
      color: '#14253D',
      market: 'KRX',
    },
)
const {
  quote,
  chart,
  period,
  history,
  interval,
  retryHistory,
  loading,
  refreshing,
  error,
  chartLoading,
  chartError,
  refresh,
  connection,
  reconnect,
} = useStockMarket(symbol)
const tab = ref('차트')
const documentKind = ref<DocumentKind>('news')
const change = computed(() =>
  quote.value ? describeChange(quote.value) : null,
)
const trend = computed(() =>
  period.value === '3개월'
    ? historyTrend(history.value, stock.value.name)
    : chartTrend(chart.value, stock.value.name, period.value),
)
function readTrend() {
  speak(trend.value, {
    title: '수집 구간 경향 읽기',
    message: '수집된 구간의 경향과 이력 범위를 읽고 있어요.',
  })
}
async function toggleLiveSound() {
  if (liveSoundArmed.value) {
    stopAudio()
    return
  }
  updatePreferences({ sound: true })
  if (await enableLiveSound())
    showToast(
      '새로운 유효 체결 시세의 상승·하락을 소리로 알려드려요. 첫 값·보합·지연·REST 조회값에는 소리가 나지 않아요.',
      { title: '시세 변화음 켜짐', icon: 'Volume2' },
    )
}
const canDraft = computed(
  () =>
    !error.value &&
    !loading.value &&
    quote.value?.symbol === symbol.value &&
    !quote.value.sample &&
    quote.value.status === 'fresh',
)
watch(quote, (next, previous) => {
  if (next && !error.value && preferences.sound && liveSoundArmed.value)
    void playTone(livePriceChange(previous, next), true)
})
watch(
  () => preferences.sound,
  (enabled) => {
    if (!enabled) stopAudio()
  },
)
onBeforeUnmount(stopAudio)
watch(symbol, stopAudio, { flush: 'sync' })
const connectionLabel = computed(
  () =>
    ({
      idle: '현재가 조회',
      connecting: '실시간 시세 연결 중',
      connected: '실시간 연결됨',
      reconnecting: '실시간 시세에 다시 연결하고 있어요',
      failed: '실시간 연결을 복구하지 못했어요',
    })[connection.value],
)
function retryStream() {
  stopAudio()
  reconnect()
  void refresh(true)
}
const candles = computed(
  () =>
    chart.value?.bars.map((b) => ({
      time: b.start,
      gapBefore: 'gapBefore' in b ? b.gapBefore : undefined,
      status: b.status,
      open: Number(b.open),
      high: Number(b.high),
      low: Number(b.low),
      close: Number(b.close),
      volume: b.volume,
    })) ?? [],
)
const date = computed(() =>
  quote.value
    ? new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(quote.value.asOf ?? quote.value.receivedAt))
    : '',
)
const statusLabel = computed(
  () =>
    error.value ||
    (loading.value
      ? '시세를 확인하고 있어요'
      : quote.value?.status === 'unverified'
        ? `${providerName(quote.value.source)} 조회 시세 · 체결 기준 시각 미제공`
        : quote.value?.status === 'stale'
          ? '시세 업데이트가 지연되고 있어요'
          : quote.value?.status === 'future'
            ? '시세 기준 시각을 확인해주세요'
            : quote.value?.sample
              ? '파이프라인 예시 데이터예요'
              : '최근 수신 시세'),
)
function readQuote() {
  const snapshot = quote.value
  speak(compactMarketQuoteNarration(snapshot, stock.value.name, error.value), {
    title: '현재가 읽기',
    message: `${stock.value.name}의 시세와 기준 시각을 읽고 있어요.`,
  })
}
function selectTab(item: string) {
  stopAudio()
  tab.value = item
}
function chooseInterval(value: Interval) {
  stopAudio()
  interval.value = value
}
function retryChart() {
  stopAudio()
  if (period.value === '3개월' && quote.value) retryHistory()
  else void refresh(true)
}
function selectPeriod(value: string) {
  stopAudio()
  period.value = value
}
function refreshQuote() {
  stopAudio()
  void refresh(true)
}
</script>

<template>
  <div v-if="/^\d{6}$/.test(symbol)" class="page stock-page page-enter">
    <RouterLink to="/search" class="back-link"
      ><AppIcon name="ArrowLeft" :size="20" />종목 목록</RouterLink
    >
    <section class="panel stock-summary" :aria-busy="loading">
      <div class="section-heading">
        <div class="stock-title">
          <StockLogo :stock="stock" />
          <div>
            <h1>{{ stock.name }}</h1>
            <span class="section-caption"
              >{{ symbol }} · {{ stock.market }}</span
            >
          </div>
        </div>
        <button
          class="icon-button watch-button"
          :class="{ selected: watched.includes(symbol) }"
          :aria-label="`${stock.name} 관심 종목 ${watched.includes(symbol) ? '해제' : '추가'}`"
          :aria-pressed="watched.includes(symbol)"
          @click="toggleWatch(symbol)"
        >
          <AppIcon name="Star" />
        </button>
      </div>
      <template v-if="quote">
        <p
          class="stock-price numeric"
          tabindex="0"
          :data-narration="
            compactMarketQuoteNarration(quote, stock.name, error)
          "
        >
          {{ formatWon(quote.price) }}
        </p>
        <template v-if="change?.direction">
          <p
            class="stock-change numeric"
            :class="{
              'price-up': change.direction === 'UP',
              'price-down': change.direction === 'DOWN',
            }"
          >
            <span aria-hidden="true"
              >전일 대비 {{ change.arrow }} {{ change.label }}
              {{ change.amount }} ({{ change.rate }})</span
            >
            <span class="sr-only">{{ change.spoken }}</span>
          </p>
          <p class="section-caption quote-reference">
            전일 종가 {{ change.close }}
            <span
              ><time :datetime="change.date">{{ change.date }}</time> 기준</span
            >
          </p>
        </template>
        <p v-else class="section-caption">{{ change?.spoken }}</p>
        <p class="section-caption" data-testid="quote-source-time">
          {{
            quote.sample
              ? '예시 데이터'
              : isRestQuote(quote)
                ? `${providerName(quote.source)} 현재가 조회 · 조회 시각`
                : `${providerName(quote.source)} 수집 시세`
          }}
          · {{ date }}
          {{ formatTime(quote.asOf ?? quote.receivedAt) }}
        </p>
      </template>
      <p v-else class="quote-loading" :class="{ 'loading-status': loading }">
        {{
          loading ? '시세를 확인하고 있어요…' : '확인할 수 있는 시세가 없어요'
        }}
      </p>
      <div class="quote-actions" role="group" aria-label="현재가와 소리 조작">
        <button
          class="button button-secondary"
          :aria-pressed="liveSoundArmed"
          @click="toggleLiveSound"
        >
          <AppIcon name="AudioLines" />시세 변화음
          {{ liveSoundArmed ? '켜짐' : '시작' }}
        </button>
        <button class="button button-secondary" @click="readQuote">
          <AppIcon name="Volume2" />현재가 읽기
        </button>
        <button class="button button-secondary" @click="stopAudioWithFeedback">
          <AppIcon name="Square" />소리 중지
        </button>
        <button
          class="refresh-action"
          :disabled="refreshing"
          @click="refreshQuote"
        >
          <RefreshIcon :spinning="refreshing" />{{
            refreshing ? '확인 중' : '시세 다시 확인'
          }}
        </button>
      </div>
    </section>
    <section
      v-if="connection !== 'idle'"
      class="status-notice"
      aria-label="시세 연결 상태"
    >
      <RefreshIcon />
      <div>
        <p role="status" data-testid="quote-connection">
          {{ connectionLabel }}
        </p>
        <p>
          연결 상태와 시세 기준 시각은 달라요. 아래 시세 상태를 함께
          확인해주세요.
        </p>
        <button
          v-if="connection === 'failed'"
          class="refresh-action"
          @click="retryStream"
        >
          <RefreshIcon />실시간 다시 연결
        </button>
      </div>
    </section>
    <section
      v-if="error || loading || quote?.status !== 'fresh'"
      class="status-notice"
    >
      <AppIcon name="CircleAlert" />
      <div>
        <h2 aria-live="polite" aria-atomic="true">{{ statusLabel }}</h2>
        <p v-if="quote?.sample">예시 시세예요.</p>
        <p v-else-if="quote && isRestQuote(quote)">
          조회한 시세예요. 체결 기준 시각이 없어 실시간 여부는 확인할 수 없어요.
        </p>
        <p v-else-if="quote">
          마지막 확인 {{ date }}
          {{ formatTime(quote.asOf ?? quote.receivedAt) }}. 화면의 가격 기준
          시각을 확인해주세요.
        </p>
        <p v-else>시세를 불러오지 못했어요. 잠시 후 다시 확인해주세요.</p>
      </div>
    </section>
    <section class="panel chart-panel">
      <div class="underline-tabs" role="group" aria-label="종목 정보">
        <button
          v-for="item in ['차트', '종목 정보', '뉴스·공시']"
          :key="item"
          :aria-pressed="tab === item"
          @click="selectTab(item)"
        >
          {{ item }}
        </button>
      </div>
      <template v-if="tab === '차트'">
        <div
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
        <template v-if="period === '3개월'">
          <div class="filter-tabs" role="group" aria-label="봉 단위">
            <button
              v-for="(title, unit) in intervals"
              :key="unit"
              :aria-pressed="interval === unit"
              @click="chooseInterval(unit)"
            >
              {{ title }}
            </button>
          </div>
          <GuideNote title="차트 기준">
            키움 비수정주가 · 한국 시간 기준 잠정 집계예요. 빈 구간은 휴장과
            수집 누락을 구분할 수 없어요.
          </GuideNote>
        </template>
        <GuideNote v-else title="차트 기준">
          {{
            period === '1주'
              ? '마지막 시세 기준 최근 7일 · 5분 간격'
              : '마지막 시세 기준 최근 24시간 · 1분 간격'
          }}
          · 수집된 구간만 표시해요.
          <span
            v-if="
              chart?.source === 'kiwoom-mixed' ||
              (chart?.source === 'kiwoom-ticks' &&
                chart.bars.some(
                  (bar) =>
                    'source' in bar && bar.source === 'kiwoom-rest-minute',
                ))
            "
            >누락된 구간은 키움에서 조회한 1분봉으로 채웠어요.</span
          >
          <span v-else-if="chart?.source.endsWith('-rest-minute')"
            >분봉과 현재가의 기준 시각이 다를 수 있어요.</span
          >
        </GuideNote>
        <section class="status-notice" aria-labelledby="trend-title">
          <AppIcon name="ChartNoAxesCombined" />
          <div>
            <h2 id="trend-title">수집 구간 경향</h2>
            <p>
              {{
                chartLoading || loading
                  ? '경향을 확인하고 있어요.'
                  : chartError
                    ? '차트 조회에 실패해 경향을 확인할 수 없어요.'
                    : trend
              }}
            </p>
            <button
              class="text-button"
              :disabled="chartLoading || loading || !quote || !!chartError"
              @click="readTrend"
            >
              <AppIcon name="Volume2" :size="19" />경향 읽기
            </button>
          </div>
        </section>
        <PeriodChart
          v-if="period === '3개월' && history?.bars.length"
          :key="symbol + interval"
          :data="history"
          :name="stock.name"
        />
        <PriceChart
          v-else-if="candles.length && chart && period !== '3개월'"
          :key="`${symbol}:${period}`"
          :stock="stock"
          :candles="candles"
          :sample="chart.sample"
          :unavailable="chartLoading || !!chartError"
          :notice="
            chartError ||
            (quote?.status === 'stale'
              ? '현재가 수신 지연.'
              : quote?.status === 'future'
                ? '현재가 기준 시각 확인 필요.'
                : '')
          "
          :interval-minutes="chart.intervalMinutes"
        />
        <div v-else class="empty-state" role="status">
          <AppIcon
            v-if="!chartLoading && !loading"
            name="ChartNoAxesCombined"
            :size="42"
          />
          <h2 :class="{ 'loading-status': chartLoading || loading }">
            {{
              chartLoading || loading
                ? '차트를 준비하고 있어요'
                : chartError ||
                  (!quote
                    ? '시세를 확인한 후 차트를 조회할 수 있어요'
                    : period === '3개월'
                      ? '해당 기간에 수집된 ' +
                        intervals[interval] +
                        '이 없어요'
                      : '해당 기간에 수집된 분봉이 없어요')
            }}
          </h2>
          <p v-if="!chartLoading && !loading && !chartError">
            수집되지 않은 구간을 가상의 봉으로 채우지 않아요.
          </p>
          <button
            v-if="chartError || (!quote && !loading)"
            class="refresh-action"
            :disabled="refreshing && !quote"
            @click="retryChart"
          >
            <RefreshIcon :spinning="refreshing" />차트 다시 확인
          </button>
        </div>
      </template>
      <dl
        v-else-if="tab === '종목 정보'"
        class="detail-list"
        tabindex="0"
        data-narration
      >
        <div>
          <dt>종목 코드</dt>
          <dd>{{ symbol }}</dd>
        </div>
        <div>
          <dt>데이터 출처</dt>
          <dd>
            {{
              quote
                ? isRestQuote(quote)
                  ? `${providerName(quote.source)} REST 조회 파이프라인`
                  : `${providerName(quote.source)} 체결 수집 파이프라인`
                : '아직 확인되지 않았어요'
            }}
          </dd>
        </div>
        <div>
          <dt>현재 상태</dt>
          <dd>{{ statusLabel }}</dd>
        </div>
        <div v-if="quote">
          <dt>시세 기준 시각</dt>
          <dd>
            {{
              quote.asOf
                ? `${date} ${formatTime(quote.asOf)}`
                : '제공되지 않음 · 조회 시각과 구분'
            }}
          </dd>
        </div>
        <div>
          <dt>차트 이력</dt>
          <dd>잠정 집계 · 수집 범위 완전성 미확인</dd>
        </div>
      </dl>
      <div v-else>
        <DocumentTabs :kind="documentKind" @select="documentKind = $event" />
        <DocumentFeed :symbol="symbol" :kind="documentKind" />
      </div>
    </section>
    <section class="order-entry panel">
      <div>
        <h2><AppIcon name="Wallet" />키움 모의계좌 · 주문 초안</h2>
        <p>
          {{
            canDraft
              ? '주문 한도를 조회하고 초안을 만들 수 있어요.'
              : '최신 시세가 확인되면 초안을 만들 수 있어요.'
          }}
        </p>
      </div>
      <div v-if="canDraft" class="button-row">
        <RouterLink
          :to="'/order/' + symbol + '?side=sell'"
          class="button button-secondary"
          >모의 매도</RouterLink
        >
        <RouterLink
          :to="'/order/' + symbol + '?side=buy'"
          class="button button-primary"
          >모의 매수</RouterLink
        >
      </div>
      <div v-else class="button-row">
        <button class="button button-secondary" disabled>모의 매도</button
        ><button class="button button-primary" disabled>모의 매수</button>
      </div>
    </section>
  </div>
  <div v-else class="page empty-state">
    <h1>종목 코드를 확인해주세요</h1>
    <RouterLink to="/search" class="button button-primary"
      >종목 검색</RouterLink
    >
  </div>
</template>

<style scoped>
.quote-actions {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
}
.quote-actions .button {
  padding: 12px 8px;
  min-height: 56px;
  overflow-wrap: anywhere;
}
.quote-actions .button[aria-pressed='true'] {
  background: var(--brand);
  color: white;
}
.quote-actions svg,
.order-entry svg {
  flex: none;
}
.order-entry > div:first-child p {
  font-size: 1.125rem;
  color: var(--ink);
}
.order-entry h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.25rem;
}
</style>
