<script setup lang="ts">
import { computed, ref } from 'vue'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { speak, stopAudio } from '@/features/accessibility/stores/audio'
import { formatWon } from '@/utils/format'
import {
  intervals,
  observation,
  periodLabel,
  type PeriodChart,
} from '../utils/periodChart'

const props = defineProps<{ data: PeriodChart; name: string }>()
const { preferences } = usePreferencesStore()
const visible = ref(false)
const table = ref(false)
const fields = {
  open: '시가',
  close: '종가',
  high: '고가',
  low: '저가',
} as const
const bars = computed(() => props.data.bars)
const selected = ref(bars.value.at(-1)!.startDate)
const index = computed(() =>
  bars.value.findIndex((b) => b.startDate === selected.value),
)
const bar = computed(() => bars.value[index.value]!)
const label = computed(() => intervals[props.data.interval])
const movement = computed(() => {
  const diff = Number(bar.value.close) - Number(bar.value.open)
  return diff === 0 ? '보합' : diff > 0 ? '상승' : '하락'
})
const plot = computed(() => {
  const low = Math.min(...bars.value.map((b) => Number(b.low)))
  const high = Math.max(...bars.value.map((b) => Number(b.high)))
  const y = (price: string) =>
    high === low ? 100 : 185 - (170 * (Number(price) - low)) / (high - low)
  const start = Date.parse(props.data.start)
  const span = Date.parse(props.data.end) - start + 86400000
  // 날짜가 없는 구간은 간격을 남긴다. 주·월봉은 조회 범위 안의 중점에 배치한다.
  const points = bars.value.map((b) => {
    const from = Date.parse(b.startDate),
      to = Date.parse(b.endDate) + 86400000
    return {
      x: 12 + (496 * ((from + to) / 2 - start)) / span,
      w: Math.max(2, Math.min(36, (340 * (to - from)) / span)),
      top: y(b.high),
      bottom: y(b.low),
      open: y(b.open),
      close: y(b.close),
    }
  })
  return { low, high, points }
})
function select(i: number) {
  const next = bars.value[i]
  if (!next || selected.value === next.startDate) return
  stopAudio()
  selected.value = next.startDate
}
function point(event: PointerEvent) {
  const bounds = (event.currentTarget as SVGSVGElement).getBoundingClientRect()
  const x = (520 * (event.clientX - bounds.left)) / bounds.width
  const points = plot.value.points
  select(
    points.reduce(
      (best, p, i) =>
        Math.abs(p.x - x) < Math.abs(points[best]!.x - x) ? i : best,
      0,
    ),
  )
}
function read() {
  const b = bar.value
  speak(
    `${props.name} ${label.value} ${periodLabel(b)}. ${observation(b)}. 잠정 집계. ${movement.value}. 시가 ${formatWon(b.open)}, 종가 ${formatWon(b.close)}, 고가 ${formatWon(b.high)}, 저가 ${formatWon(b.low)}, 거래량 ${b.volume.toLocaleString('ko-KR')}주.`,
    {
      title: '선택 봉 읽기',
      message: '선택한 기간의 가격과 거래량을 읽고 있어요.',
    },
  )
}
</script>

<template>
  <div class="price-chart history">
    <p class="section-caption" v-if="preferences.mode === 'voice'">
      {{ data.start }} ~ {{ data.end }} 조회 · 한국 시간 기준
    </p>
    <button
      v-if="preferences.mode === 'voice'"
      class="text-button"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      {{ visible ? '차트 그림 숨기기' : '차트 그림 보기' }}
    </button>
    <template v-if="preferences.mode !== 'voice' || visible">
      <div class="chart-time-labels">
        <span>최고 {{ formatWon(String(plot.high)) }}</span
        ><span>최저 {{ formatWon(String(plot.low)) }}</span>
      </div>
      <svg
        class="chart-svg"
        viewBox="0 0 520 200"
        preserveAspectRatio="none"
        role="img"
        :aria-label="
          name +
          ' ' +
          label +
          ' 가격 차트. 아래에서 봉별 가격과 거래량을 확인할 수 있어요.'
        "
        @pointerdown="point"
      >
        <line
          v-for="y in [15, 57, 100, 143, 185]"
          :key="y"
          x1="0"
          x2="520"
          :y1="y"
          :y2="y"
          class="chart-grid"
        />
        <g v-for="(p, i) in plot.points" :key="bars[i]!.startDate">
          <line
            v-if="i === index"
            :x1="p.x"
            :x2="p.x"
            y1="0"
            y2="200"
            class="chart-selection"
          />
          <g
            :class="
              p.open === p.close
                ? 'flat'
                : p.open > p.close
                  ? 'candle-up'
                  : 'candle-down'
            "
          >
            <line :x1="p.x" :x2="p.x" :y1="p.top" :y2="p.bottom" />
            <rect
              :x="p.x - p.w / 2"
              :width="p.w"
              :y="Math.min(p.open, p.close)"
              :height="Math.max(1, Math.abs(p.close - p.open))"
            />
          </g>
          <circle
            v-if="i === index"
            :cx="p.x"
            :cy="p.close"
            r="6"
            class="chart-dot"
          />
        </g>
      </svg>
      <div class="chart-time-labels">
        <span>{{ data.start }}</span><span>{{ data.end }}</span>
      </div>
    </template>
    <label class="chart-range-label"
      >선택 봉 탐색 ({{ index + 1 }} / {{ bars.length }})
      <input
        type="range"
        min="0"
        :max="bars.length - 1"
        :disabled="bars.length === 1"
        :value="index"
        aria-label="선택 봉 탐색"
        :aria-valuetext="periodLabel(bar) + ' 종가 ' + formatWon(bar.close)"
        @input="select(Number(($event.target as HTMLInputElement).value))"
      />
    </label>
    <div class="selected-candle" aria-live="polite" aria-atomic="true">
      <strong>{{ periodLabel(bar) }} · {{ movement }}</strong>
      <p class="section-caption">{{ observation(bar) }}</p>
      <dl class="quote-grid">
        <div v-for="(title, key) in fields" :key="key">
          <dt>{{ title }}</dt>
          <dd>{{ formatWon(bar[key]) }}</dd>
        </div>
        <div>
          <dt>거래량</dt>
          <dd>{{ bar.volume.toLocaleString('ko-KR') }}주</dd>
        </div>
      </dl>
    </div>
    <div class="chart-controls">
      <button
        class="button button-secondary"
        :disabled="index === 0"
        @click="select(index - 1)"
      >
        이전 봉
      </button>
      <button
        class="button button-secondary"
        :disabled="index === bars.length - 1"
        @click="select(index + 1)"
      >
        다음 봉
      </button>
      <button class="button button-secondary" @click="read">
        선택 봉 읽기
      </button>
      <button class="button button-secondary" @click="stopAudio">
        소리 중지
      </button>
    </div>
    <p class="section-caption">
      구간 음향 재생은 1일 차트의 1분봉에서 이용할 수 있어요.
    </p>
    <button
      class="disclosure-button"
      :aria-expanded="table"
      @click="table = !table"
    >
      차트 데이터 표 <span aria-hidden="true">{{ table ? '−' : '+' }}</span>
    </button>
    <div
      v-if="table"
      class="table-scroll"
      role="region"
      aria-label="기간별 시세 표"
      tabindex="0"
    >
      <table>
        <caption class="sr-only">
          {{
            name
          }}
          {{
            label
          }}
          비수정주가 잠정 집계
        </caption>
        <thead>
          <tr>
            <th scope="col">기간</th>
            <th v-for="title in fields" :key="title" scope="col">
              {{ title }}
            </th>
            <th scope="col">거래량</th>
            <th scope="col">관측 상태</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in bars" :key="b.startDate">
            <th scope="row">{{ periodLabel(b) }}</th>
            <td v-for="(title, key) in fields" :key="title">
              {{ formatWon(b[key]) }}
            </td>
            <td>{{ b.volume.toLocaleString('ko-KR') }}주</td>
            <td>{{ observation(b) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
<style scoped>
.history {
  min-width: 0;
  overflow-wrap: anywhere;
}
.flat {
  stroke: var(--ink);
  fill: var(--ink);
}
.chart-svg {
  cursor: crosshair;
}
.quote-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 6rem), 1fr));
}
</style>
