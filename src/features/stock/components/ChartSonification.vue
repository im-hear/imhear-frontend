<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'

import { computed, onBeforeUnmount, ref } from 'vue'
import type { Candle } from '@/features/stock/types/stock.types'
import { buildSonification } from '@/features/stock/utils/chartSonification'
import {
  playChartSequence,
  stopAudio,
  speak,
} from '@/features/accessibility/stores/audio'
import { changeRate } from '../utils/chartTrend'
import { formatWon } from '@/utils/format'
import { speechDateTime } from '@/utils/spoken'
const props = defineProps<{
  candles: Candle[]
  intervalMinutes: number
  sample: boolean
  notice?: string
  trend?: string
  unavailable?: boolean
}>()
const emit = defineEmits<{ position: [index: number]; readTrend: [] }>()
const move = computed(() => {
  const first = props.candles[0],
    last = props.candles.at(-1)
  if (!first || !last || first === last || !first.open || props.unavailable)
    return null
  const delta = last.close - first.open
  const direction = delta > 0 ? '상승' : delta < 0 ? '하락' : '보합'
  return {
    delta,
    label:
      delta === 0
        ? direction
        : `${direction} ${formatWon(String(Math.abs(delta)))} (${changeRate(String(first.open), BigInt(delta))})`,
  }
})
const active = ref(false),
  played = ref(false),
  position = ref(-1)
const status = ref('')
const plan = computed(() =>
  buildSonification(props.candles, {
    intervalMinutes: props.intervalMinutes,
    sample: props.sample,
    now: Date.now(),
  }),
)
const reason = computed(() =>
  props.unavailable ? '차트를 확인한 뒤 재생해주세요.' : plan.value.reason,
)
const positionLabel = computed(() => {
  const c = plan.value.candles[position.value]
  if (!c) return ''
  const time = speechDateTime(c.time)
  return `${time.day} ${time.time} · 종가 ${formatWon(String(c.close))}`
})
function readDescription() {
  if (reason.value) return
  const snapshot = buildSonification(props.candles, {
    intervalMinutes: props.intervalMinutes,
    sample: props.sample,
    now: Date.now(),
  })
  speak([props.notice, snapshot.summary].filter(Boolean).join(' '), {
    title: '구간 설명',
    message: '재생 구간과 데이터 상태를 읽고 있어요.',
  })
}
function play() {
  if (reason.value) return
  // The parent retains this exact chart while range playback owns the audio controller.
  const snapshot = buildSonification(props.candles, {
    intervalMinutes: props.intervalMinutes,
    sample: props.sample,
    now: Date.now(),
  })
  if (snapshot.reason) return
  active.value = true
  played.value = true
  position.value = -1
  status.value = '가격 흐름 소리를 준비하고 있어요.'
  playChartSequence(snapshot.notes, '', {
    onPosition(index) {
      position.value = index
      status.value = '가격 흐름 재생 중이에요.'
      emit('position', index)
    },
    onEnd(result) {
      active.value = false
      position.value = -1
      status.value =
        result === 'complete'
          ? '재생을 마쳤어요.'
          : result === 'stopped'
            ? '재생을 중지했어요.'
            : '소리를 재생하지 못했어요. 브라우저 오디오 설정을 확인한 뒤 다시 들어주세요.'
    },
  })
}
onBeforeUnmount(() => {
  if (active.value) stopAudio()
})
</script>
<template>
  <section class="range-player" aria-label="구간 소리 재생">
    <div class="flow-head">
      <h3><AppIcon name="AudioLines" />가격 흐름</h3>
      <strong
        v-if="move"
        :class="{ 'price-up': move.delta > 0, 'price-down': move.delta < 0 }"
        >{{ move.label }}</strong
      >
    </div>
    <p v-if="reason" role="status">{{ reason }}</p>
    <p v-else id="range-playback-guide" class="section-caption">
      첫 시가 대비 · {{ intervalMinutes }}분봉 {{ candles.length }}개 · 소리
      {{ Number(plan.duration.toFixed(1)) }}초
    </p>
    <div class="chart-controls">
      <button
        v-if="trend"
        class="button button-secondary"
        :disabled="unavailable"
        @click="emit('readTrend')"
      >
        <AppIcon name="Volume2" />경향 읽기
      </button>
      <button
        class="button button-secondary"
        :disabled="!active && !!reason"
        :aria-describedby="
          reason || active ? undefined : 'range-playback-guide'
        "
        @click="active ? stopAudio() : play()"
      >
        <AppIcon :name="active ? 'Square' : 'AudioLines'" />
        {{
          active ? '구간 소리 중지' : played ? '다시 듣기' : '구간 소리 듣기'
        }}
      </button>
    </div>
    <details v-if="!unavailable && (trend || !reason)">
      <summary>경향과 소리 설명</summary>
      <p v-if="trend" class="trend-detail">{{ trend }}</p>
      <template v-if="!reason">
        <p class="range-summary">{{ plan.summary }}</p>
        <p>재생 중 차트는 고정되고 상단 현재가는 계속 갱신돼요.</p>
        <button class="text-button" @click="readDescription">
          <AppIcon name="Volume2" />구간 설명 읽기
        </button>
      </template>
    </details>
    <p role="status" aria-live="polite">{{ status }}</p>
    <p v-if="active && positionLabel" class="section-caption">
      재생 위치: {{ positionLabel }}
    </p>
  </section>
</template>

<style scoped>
.range-player {
  background: var(--soft);
  padding: 16px 18px 8px;
  border-radius: 12px;
  margin: 12px 0 18px;
}
.flow-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.flow-head strong {
  font-variant-numeric: tabular-nums;
}
.flow-head h3 {
  margin: 0;
}
.range-player summary {
  cursor: pointer;
  color: var(--muted);
  padding: 11px 0;
  min-height: 44px;
  font-weight: 600;
}
.range-player p {
  margin: 8px 0;
}
.range-player h3 {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.25rem;
}
.range-player svg {
  flex: none;
}
.range-summary {
  font-weight: 600;
}
.range-player .chart-controls {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  margin: 10px 0 0;
  gap: 8px;
}
.range-player .chart-controls .button {
  padding-inline: 4px;
  gap: 4px;
}
.range-player .text-button {
  width: 100%;
  margin-top: 10px;
}
.range-player [role='status']:empty {
  margin: 0;
}
</style>
