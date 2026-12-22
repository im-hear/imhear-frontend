<script setup lang="ts">
import { chartScale } from '../utils/chartScale'
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import type { Candle, Stock } from '@/features/stock/types/stock.types'
import { formatTime, formatWon } from '@/utils/format'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import {
  playTone,
  speak,
  stopAudio,
  stopAudioWithFeedback,
  speechMode,
} from '@/features/accessibility/stores/audio'
import { useToastStore } from '@/stores/toast'
import AppIcon from '@/components/ui/AppIcon.vue'
import ChartSonification from '@/features/stock/components/ChartSonification.vue'
import {
  candleNarration,
  type NarrationContext,
} from '@/features/stock/utils/candleNarration'
const { preferences, updatePreferences } = usePreferencesStore()
const { showToast } = useToastStore()
const props = withDefaults(
  defineProps<{
    candles: Candle[]
    stock: Pick<Stock, 'name' | 'symbol'>
    sample?: boolean
    intervalMinutes?: number
    notice?: string
    unavailable?: boolean
  }>(),
  { sample: true, intervalMinutes: 1, notice: '' },
)
const selected = ref(props.candles.length - 1)
const table = ref(false)
const view = ref<'line' | 'candles'>('line')
const visualRequested = ref(false)
const visualVisible = computed(
  () => preferences.mode !== 'voice' || visualRequested.value,
)
const current = computed(() => props.candles[selected.value])
const max = computed(() => Math.max(...props.candles.map((c) => c.high)))
const min = computed(() => Math.min(...props.candles.map((c) => c.low)))
const y = (value: number) =>
  28 + ((max.value - value) / Math.max(1, max.value - min.value)) * 180
const scale = computed(() => chartScale(props.candles, props.intervalMinutes))
const x = (index: number) => scale.value.positions[index]!
const direction = computed(() =>
  Math.sign((props.candles.at(-1)?.close ?? 0) - (props.candles[0]?.open ?? 0)),
)
const segments = computed(() => {
  const groups: number[][] = []
  props.candles.forEach((_, index) => {
    if (!index || scale.value.breaks.has(index)) groups.push([])
    groups.at(-1)!.push(index)
  })
  return groups.map((indices) => ({
    first: x(indices[0]!),
    single: indices.length === 1 ? y(props.candles[indices[0]!]!.close) : null,
    last: x(indices.at(-1)!),
    points: indices
      .map((i) => `${x(i)},${y(props.candles[i]!.close)}`)
      .join(' '),
  }))
})
const timeLabelIndices = computed(() => [
  ...new Set([
    0,
    Math.floor((props.candles.length - 1) / 2),
    props.candles.length - 1,
  ]),
])
const daily = computed(() => props.intervalMinutes === 1440)
const dateLabel = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
})
const candleTime = (value: string) =>
  dateLabel.format(new Date(value)) +
  (daily.value ? '' : ' ' + formatTime(value))
let selectedReading:
  { mode: 'brief' | 'detail'; active: () => boolean } | undefined
function choose(index: number, continueReading = false) {
  const mode =
    continueReading && selectedReading?.active()
      ? selectedReading.mode
      : undefined
  stopAudio()
  const next = Math.min(Math.max(0, index), props.candles.length - 1)
  const before = current.value?.close
  selected.value = next
  if (mode) {
    readSelected(mode)
    return
  }
  if (preferences.sound && before !== undefined && current.value)
    void playTone(current.value.close - before)
}
let completedContext: NarrationContext | undefined
function readSelected(mode: 'brief' | 'detail' = 'brief') {
  const c = current.value
  if (!c) return
  const narration = candleNarration(
    {
      stock: props.stock,
      candle: { ...c },
      sample: props.sample,
      intervalMinutes: props.intervalMinutes,
      notice: props.notice,
      now: Date.now(),
    },
    mode,
    completedContext,
  )
  const title = mode === 'detail' ? '상세 읽기' : '선택 시점 읽기'
  const active = speak(narration.text, {
    title,
    message: `${props.stock.name}의 선택한 시점${mode === 'detail' ? ' 상세 정보를' : '을'} 읽고 있어요.`,
    onComplete: () => {
      completedContext = narration.context
    },
  })
  selectedReading = { mode, active }
}
function toggleChartSound() {
  stopAudio()
  updatePreferences({ sound: !preferences.sound })
  showToast(
    preferences.sound
      ? '차트 소리를 켰어요. 차트를 움직이면 가격 변화를 소리로 들을 수 있어요.'
      : '차트 소리를 껐어요.',
    { title: '차트 소리', icon: 'Volume2' },
  )
}
function pointerSelect(event: PointerEvent) {
  const bounds =
    event.currentTarget instanceof SVGElement
      ? event.currentTarget.getBoundingClientRect()
      : null
  if (!bounds) return
  if (event.type === 'pointerdown' && event.currentTarget instanceof Element)
    event.currentTarget.setPointerCapture(event.pointerId)
  if (event.buttons || event.type === 'pointerdown')
    choose(
      props.candles.reduce(
        (best, _, index) =>
          Math.abs(
            x(index) - ((event.clientX - bounds.left) / bounds.width) * 520,
          ) <
          Math.abs(
            x(best) - ((event.clientX - bounds.left) / bounds.width) * 520,
          )
            ? index
            : best,
        0,
      ),
    )
}
watch(
  () => props.stock.symbol,
  () => {
    selected.value = props.candles.length - 1
    completedContext = undefined
    stopAudio()
  },
)
watch(
  // 현재가 지연 안내는 다음 읽기에 반영하고 진행 중인 봉 낭독은 유지한다.
  () => [props.intervalMinutes, props.sample],
  () => {
    completedContext = undefined
    stopAudio()
  },
)
onBeforeUnmount(stopAudio)
watch(
  () => props.candles,
  (next, before) => {
    const old = before[selected.value]
    const time = before[selected.value]?.time
    const found = next.findIndex((c) => c.time === time)
    selected.value = found >= 0 ? found : next.length - 1
    if (
      JSON.stringify(old) !== JSON.stringify(next[selected.value]) &&
      speechMode.value !== 'idle'
    )
      stopAudio()
  },
)
</script>
<template>
  <div class="price-chart">
    <div class="chart-toolbar">
      <span class="section-caption"
        >{{ sample ? '예시' : '수집 시세' }} ·
        {{ daily ? '일봉' : intervalMinutes + '분 간격' }} · 잠정 집계</span
      >
      <div
        v-if="visualVisible"
        class="mini-segment"
        role="group"
        aria-label="차트 형태"
      >
        <button :aria-pressed="view === 'line'" @click="view = 'line'">
          선</button
        ><button :aria-pressed="view === 'candles'" @click="view = 'candles'">
          봉
        </button>
      </div>
    </div>
    <button
      v-if="preferences.mode === 'voice'"
      type="button"
      class="text-button"
      :aria-pressed="visualRequested"
      @click="visualRequested = !visualRequested"
    >
      <AppIcon name="ChartNoAxesCombined" />{{
        visualRequested ? '차트 그림 숨기기' : '차트 그림 보기'
      }}
    </button>
    <div
      v-if="visualVisible"
      class="chart-frame"
      :style="{
        '--series':
          direction > 0
            ? 'var(--up)'
            : direction < 0
              ? 'var(--down)'
              : 'var(--muted)',
      }"
    >
      <div class="range-prices">
        <span>최고 {{ formatWon(String(max)) }}</span>
        <span>최저 {{ formatWon(String(min)) }}</span>
      </div>
      <svg
        class="chart-svg"
        viewBox="0 0 520 250"
        preserveAspectRatio="none"
        role="img"
        :aria-label="`${stock.name} ${sample ? '예시 ' : ''}가격 차트. 잠정 집계이며 완전한 이력은 미확인이에요. 아래 선택 조작과 데이터 표로 같은 정보를 확인할 수 있어요.`"
        @pointerdown="pointerSelect"
        @pointermove="pointerSelect"
        @pointercancel="stopAudio"
        @pointerup="stopAudio"
      >
        <g v-for="index in 4" :key="index">
          <line
            x1="0"
            :y1="28 + (index - 1) * 60"
            x2="515"
            :y2="28 + (index - 1) * 60"
            class="chart-grid"
          />
        </g>
        <template v-if="view === 'line'">
          <template v-for="segment in segments" :key="segment.first">
            <polygon
              :points="`${segment.first},214 ${segment.points} ${segment.last},214`"
              class="chart-area"
            />
            <circle
              v-if="segment.single !== null"
              class="chart-single"
              :cx="segment.first"
              :cy="segment.single"
              r="2"
              fill="var(--series)"
            />
            <polyline v-else :points="segment.points" class="chart-line" />
          </template>
        </template>
        <g v-else>
          <g
            v-for="(candle, index) in candles"
            :key="candle.time"
            :class="candle.close >= candle.open ? 'candle-up' : 'candle-down'"
          >
            <line
              :x1="x(index)"
              :x2="x(index)"
              :y1="y(candle.high)"
              :y2="y(candle.low)"
            />
            <rect
              :x="x(index) - scale.width / 2"
              :y="Math.min(y(candle.open), y(candle.close))"
              :width="scale.width"
              :height="Math.max(2, Math.abs(y(candle.open) - y(candle.close)))"
            />
          </g>
        </g>
        <line
          :x1="x(selected)"
          :x2="x(selected)"
          y1="16"
          y2="220"
          class="chart-selection"
        />
        <circle
          v-if="current"
          :cx="x(selected)"
          :cy="y(current.close)"
          r="5"
          class="chart-dot"
        />
      </svg>
      <div class="chart-scale" aria-hidden="true">
        <span v-for="index in 4" :key="index">{{
          Math.round(max - ((max - min) / 3) * (index - 1)).toLocaleString(
            'ko-KR',
          )
        }}</span>
      </div>
      <div class="chart-time-labels" aria-hidden="true">
        <span v-for="index in timeLabelIndices" :key="index">{{
          candles[index] ? candleTime(candles[index]!.time) : ''
        }}</span>
      </div>
    </div>
    <p v-if="visualVisible && scale.breaks.size" class="section-caption">
      시간 간격은 줄여 표시해요. 선이 끊긴 구간은 경향 읽기에서 확인할 수
      있어요.
    </p>
    <ChartSonification
      :candles="candles"
      :interval-minutes="intervalMinutes"
      :sample="sample"
      :notice="notice"
      :unavailable="unavailable"
      @position="selected = $event"
    />
    <label class="chart-range-label"
      >선택 봉 탐색<input
        type="range"
        aria-describedby="candle-explore-help"
        min="0"
        :max="candles.length - 1"
        :value="selected"
        :aria-valuetext="
          current
            ? `${candleTime(current.time)}, 종가 ${formatWon(String(current.close))}`
            : '데이터 없음'
        "
        @input="choose(Number(($event.target as HTMLInputElement).value))"
        @pointerup="stopAudio"
        @pointercancel="stopAudio"
    /></label>
    <p id="candle-explore-help">
      좌우 방향키나 아래의 이전 봉·다음 봉 버튼으로 시점을 바꿀 수 있어요.
    </p>
    <div v-if="current" class="selected-candle">
      <div class="section-heading">
        <strong>{{ candleTime(current.time) }}</strong><span
          class="section-caption"
          >선택한 봉</span
        >
      </div>
      <dl class="quote-grid">
        <div>
          <dt>시가</dt>
          <dd>{{ formatWon(String(current.open)) }}</dd>
        </div>
        <div>
          <dt>종가</dt>
          <dd>{{ formatWon(String(current.close)) }}</dd>
        </div>
        <div>
          <dt>고가</dt>
          <dd>{{ formatWon(String(current.high)) }}</dd>
        </div>
        <div>
          <dt>저가</dt>
          <dd>{{ formatWon(String(current.low)) }}</dd>
        </div>
        <div>
          <dt>거래량</dt>
          <dd>{{ current.volume.toLocaleString('ko-KR') }}주</dd>
        </div>
      </dl>
    </div>
    <div
      class="chart-controls"
      role="group"
      aria-label="선택한 봉 탐색과 읽기"
      data-preserve-reading
    >
      <button
        class="button button-secondary"
        :disabled="selected <= 0"
        @click="choose(selected - 1, true)"
      >
        <AppIcon name="ArrowLeft" />이전 봉</button
      ><button
        class="button button-secondary"
        :disabled="selected >= candles.length - 1"
        @click="choose(selected + 1, true)"
      >
        다음 봉<AppIcon name="ArrowRight" /></button
      ><button class="button button-secondary" @click="readSelected('brief')">
        <AppIcon name="Volume2" />선택 시점 읽기</button
      ><button class="button button-secondary" @click="readSelected('detail')">
        <AppIcon name="Volume2" />상세 읽기</button
      ><button
        class="button button-secondary"
        :aria-pressed="preferences.sound"
        @click="toggleChartSound"
      >
        <AppIcon name="Volume2" />{{
          preferences.sound ? '차트 소리 끄기' : '차트 소리 켜기'
        }}</button
      ><button class="button button-secondary" @click="stopAudioWithFeedback">
        <AppIcon name="Square" />소리 중지
      </button>
    </div>
    <button
      class="disclosure-button"
      :aria-expanded="table"
      aria-controls="chart-data"
      @click="table = !table"
    >
      차트 데이터 표 <AppIcon name="ChevronDown" />
    </button>
    <div
      v-if="table"
      id="chart-data"
      class="table-scroll"
      tabindex="0"
      role="region"
      aria-label="차트 데이터 표"
    >
      <table>
        <caption class="sr-only">
          {{
            stock.name
          }}
          {{
            sample ? '예시' : '수집 시세'
          }}
          {{
            daily ? '일봉' : intervalMinutes + '분봉'
          }}
          · 잠정 집계
        </caption>
        <thead>
          <tr>
            <th scope="col">{{ daily ? '거래일' : '기준 시각' }}</th>
            <th scope="col">시가</th>
            <th scope="col">고가</th>
            <th scope="col">저가</th>
            <th scope="col">종가</th>
            <th scope="col">거래량 (주)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in candles" :key="c.time">
            <th scope="row">{{ candleTime(c.time) }}</th>
            <td>{{ c.open.toLocaleString() }}</td>
            <td>{{ c.high.toLocaleString() }}</td>
            <td>{{ c.low.toLocaleString() }}</td>
            <td>{{ c.close.toLocaleString() }}</td>
            <td>{{ c.volume.toLocaleString('ko-KR') }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.chart-frame {
  container-type: inline-size;
}
.chart-time-labels {
  grid-column: 1/-1;
}
@container (max-width: 32rem) {
  .chart-time-labels span:nth-child(2):not(:last-child) {
    display: none;
  }
  .chart-time-labels {
    font-size: 0.875rem;
  }
}

.range-prices {
  grid-column: 1/-1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.chart-frame .chart-svg .chart-line {
  stroke: var(--series);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.chart-frame .chart-svg .chart-area {
  fill: var(--series);
  opacity: 0.09;
}
.chart-frame .chart-dot {
  fill: var(--series);
}
.chart-frame .candle-up,
.chart-frame .candle-down {
  stroke-width: 0.7;
}

.price-chart > .chart-controls {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.price-chart > .chart-controls .button {
  min-height: 54px;
  font-size: 1.125rem;
  overflow-wrap: anywhere;
}
.price-chart > .chart-controls svg {
  flex: none;
}
.chart-range-label {
  font-size: 1.125rem;
  font-weight: 650;
  color: var(--ink);
  margin-bottom: 4px;
}
#candle-explore-help {
  line-height: 1.6;
  margin-top: 0;
}
.selected-candle .quote-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
}
.selected-candle dd {
  font-size: 1.125rem;
  overflow-wrap: anywhere;
}
.disclosure-button {
  padding: 12px;
  background: var(--soft);
  border: 1px solid var(--control-line);
  border-radius: 12px;
}
.disclosure-button[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
@media (max-width: 26rem) {
  .price-chart > .chart-controls .button:nth-child(n + 3) {
    grid-column: 1/-1;
  }
}
</style>
