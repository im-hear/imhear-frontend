<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import type { Candle, Stock } from '../domain/market'
import { formatTime, formatWon } from '../domain/finance'
import { preferences, updatePreferences } from '../composables/preferences'
import {
  playTone,
  speak,
  stopAudio,
  stopAudioWithFeedback,
} from '../composables/audio'
import { showToast } from '../composables/toast'
import AppIcon from './AppIcon.vue'
const props = defineProps<{ candles: Candle[]; stock: Stock }>()
const selected = ref(props.candles.length - 1)
const table = ref(false)
const view = ref<'line' | 'candles'>('line')
const current = computed(() => props.candles[selected.value])
const max = computed(() => Math.max(...props.candles.map((c) => c.high)))
const min = computed(() => Math.min(...props.candles.map((c) => c.low)))
const y = (value: number) =>
  28 + ((max.value - value) / Math.max(1, max.value - min.value)) * 180
const x = (index: number) =>
  12 + (index / Math.max(1, props.candles.length - 1)) * 496
const line = computed(() =>
  props.candles.map((c, i) => `${x(i)},${y(c.close)}`).join(' '),
)
function choose(index: number) {
  const next = Math.min(Math.max(0, index), props.candles.length - 1)
  const before = current.value?.close
  selected.value = next
  if (preferences.sound && before !== undefined && current.value)
    void playTone(current.value.close - before)
}
function readSelected() {
  const c = current.value
  if (c)
    speak(
      `${props.stock.name}, 예시 데이터. ${formatTime(c.time)}. 시가 ${c.open}원, 고가 ${c.high}원, 저가 ${c.low}원, 종가 ${c.close}원. 거래량 ${c.volume}주.`,
      {
        title: '선택 봉 읽기',
        message: `${props.stock.name}의 선택한 봉을 읽고 있어요.`,
      },
    )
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
      Math.round(
        ((((event.clientX - bounds.left) / bounds.width) * 520 - 12) / 496) *
          (props.candles.length - 1),
      ),
    )
}
watch(
  () => props.stock.symbol,
  () => {
    selected.value = props.candles.length - 1
    stopAudio()
  },
)
onBeforeUnmount(stopAudio)
</script>
<template>
  <div class="price-chart">
    <div class="chart-toolbar">
      <span class="section-caption">예시 · 1분 간격</span>
      <div class="mini-segment" role="group" aria-label="차트 형태">
        <button :aria-pressed="view === 'line'" @click="view = 'line'">
          선</button
        ><button :aria-pressed="view === 'candles'" @click="view = 'candles'">
          봉
        </button>
      </div>
    </div>
    <div class="chart-frame">
      <svg
        class="chart-svg"
        viewBox="0 0 520 250"
        preserveAspectRatio="none"
        role="img"
        :aria-label="`${stock.name} 예시 가격 차트. 아래 선택 조작과 데이터 표로 같은 정보를 확인할 수 있어요.`"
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
          <polygon :points="`12,214 ${line} 508,214`" class="chart-area" />
          <polyline :points="line" class="chart-line" />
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
              :x="x(index) - 4"
              :y="Math.min(y(candle.open), y(candle.close))"
              width="8"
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
        <span>10:07</span><span>10:18</span><span>10:30</span>
      </div>
    </div>
    <label class="chart-range-label"
      >선택 봉 탐색<input
        type="range"
        min="0"
        :max="candles.length - 1"
        :value="selected"
        :aria-valuetext="
          current
            ? `${formatTime(current.time)}, 종가 ${formatWon(String(current.close))}`
            : '데이터 없음'
        "
        @input="choose(Number(($event.target as HTMLInputElement).value))"
        @pointerup="stopAudio"
        @pointercancel="stopAudio"
    /></label>
    <div v-if="current" class="selected-candle">
      <div class="section-heading">
        <strong>{{ formatTime(current.time) }}</strong><span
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
    <div class="chart-controls">
      <button
        class="button button-secondary"
        :disabled="selected <= 0"
        @click="choose(selected - 1)"
      >
        <AppIcon name="ArrowLeft" :size="17" />이전 봉</button
      ><button
        class="button button-secondary"
        :disabled="selected >= candles.length - 1"
        @click="choose(selected + 1)"
      >
        다음 봉<AppIcon name="ArrowRight" :size="17" /></button
      ><button class="button button-secondary" @click="readSelected">
        <AppIcon name="Volume2" :size="17" />선택 봉 읽기</button
      ><button
        class="button button-secondary"
        :aria-pressed="preferences.sound"
        @click="toggleChartSound"
      >
        <AppIcon name="Volume2" :size="17" />{{
          preferences.sound ? '차트 소리 끄기' : '차트 소리 켜기'
        }}</button
      ><button class="button button-secondary" @click="stopAudioWithFeedback">
        <AppIcon name="Square" :size="16" />소리 중지
      </button>
    </div>
    <button
      class="disclosure-button"
      :aria-expanded="table"
      aria-controls="chart-data"
      @click="table = !table"
    >
      차트 데이터 표 <AppIcon name="ChevronDown" :size="18" />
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
          예시 1분봉
        </caption>
        <thead>
          <tr>
            <th scope="col">기준 시각</th>
            <th scope="col">시가</th>
            <th scope="col">고가</th>
            <th scope="col">저가</th>
            <th scope="col">종가</th>
            <th scope="col">거래량 (주)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in candles" :key="c.time">
            <th scope="row">{{ formatTime(c.time) }}</th>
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
