<script setup lang="ts">
import ChartSoundToggle from './ChartSoundToggle.vue'
import CandleWindow from './CandleWindow.vue'
import { speechDateTime, spokenNumber } from '@/utils/spoken'
import { computed, ref, onBeforeUnmount } from 'vue'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import {
  playTone,
  speak,
  stopAudio,
} from '@/features/accessibility/stores/audio'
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
let reading: { detail: boolean; active: () => boolean } | undefined
function select(i: number, resume = false) {
  const next = bars.value[i]
  if (!next || selected.value === next.startDate) return
  const change = Number(next.close) - Number(bar.value.close)
  const previous = resume && reading?.active() ? reading : undefined
  stopAudio()
  selected.value = next.startDate
  if (previous) read(previous.detail)
  else if (preferences.sound) void playTone(change)
}
function read(detail = false) {
  const b = bar.value
  const date = (value: string) => speechDateTime(value + 'T00:00:00+09:00').day
  const period =
    b.startDate === b.endDate
      ? date(b.startDate)
      : date(b.startDate) + '부터 ' + date(b.endDate) + '까지'
  const price = (value: string) => spokenNumber(Number(value)) + ' 원'
  const brief = period + ', 시가 ' + price(b.open) + '.'
  const text = detail
    ? brief +
      ' 고가 ' +
      price(b.high) +
      ', 저가 ' +
      price(b.low) +
      ', 잠정 종가 ' +
      price(b.close) +
      '. 거래량 ' +
      spokenNumber(b.volume) +
      ' 주.'
    : brief
  reading = {
    detail,
    active: speak(text, {
      title: detail ? '상세 읽기' : '선택 봉 읽기',
      message: detail
        ? '선택한 봉의 가격과 거래량을 읽고 있어요.'
        : '선택한 기간과 시가를 읽고 있어요.',
    }),
  }
}
onBeforeUnmount(() => {
  if (reading?.active()) stopAudio()
})
</script>

<template>
  <div class="price-chart history">
    <p v-if="preferences.mode === 'voice'" class="section-caption">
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
      <CandleWindow
        :bars="bars"
        :selected="index"
        :label="name + ' ' + label"
        :date-at="(i) => periodLabel(bars[i]!)"
        @choose="select"
      />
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
        :aria-valuetext="periodLabel(bar) + ' 시가 ' + formatWon(bar.open)"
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
        @click="select(index - 1, true)"
      >
        이전 봉
      </button>
      <button
        class="button button-secondary"
        :disabled="index === bars.length - 1"
        @click="select(index + 1, true)"
      >
        다음 봉
      </button>
      <button class="button button-secondary" @click="read()">
        선택 봉 읽기
      </button>
      <button class="button button-secondary" @click="read(true)">
        상세 읽기
      </button>
      <ChartSoundToggle />
      <button class="button button-secondary" @click="stopAudio">
        소리 중지
      </button>
    </div>
    <p class="section-caption">
      이전 선택보다 종가가 오르면 높은 소리, 내리면 낮은 소리가 나요.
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
.quote-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 6rem), 1fr));
}
</style>
