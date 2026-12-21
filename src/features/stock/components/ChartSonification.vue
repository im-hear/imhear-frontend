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
import { formatWon } from '@/utils/format'
import { speechDateTime } from '@/utils/spoken'
const props = defineProps<{
  candles: Candle[]
  intervalMinutes: number
  sample: boolean
  notice?: string
  unavailable?: boolean
}>()
const emit = defineEmits<{ position: [index: number] }>()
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
    <h3><AppIcon name="AudioLines" />가격 흐름 듣기</h3>
    <p v-if="reason" role="status">{{ reason }}</p>
    <template v-else>
      <p class="range-summary">{{ plan.summary }}</p>
      <p id="range-playback-guide">
        <strong>음향 약 {{ plan.duration.toFixed(1) }}초</strong> · 버튼을
        누르면 바로 소리로 재생해요. 재생 중 차트는 고정되고 상단 현재가는 계속
        갱신돼요.
      </p>
    </template>
    <div class="chart-controls">
      <button
        class="button button-secondary"
        :disabled="!!reason || active"
        :aria-describedby="reason ? undefined : 'range-playback-guide'"
        @click="play"
      >
        <AppIcon name="AudioLines" />{{
          played ? '다시 듣기' : '구간 소리 듣기'
        }}
      </button>
      <button
        class="button button-secondary"
        :disabled="!active"
        @click="stopAudio"
      >
        <AppIcon name="Square" />구간 소리 중지
      </button>
    </div>
    <button class="text-button" :disabled="!!reason" @click="readDescription">
      <AppIcon name="Volume2" />구간 설명 읽기
    </button>
    <p role="status" aria-live="polite">{{ status }}</p>
    <p v-if="active && positionLabel" class="section-caption">
      재생 위치: {{ positionLabel }}
    </p>
    <p v-if="played && !active && !reason" class="section-caption">
      다시 듣기는 현재 화면의 구간으로 새로 시작해요.
    </p>
  </section>
</template>

<style scoped>
.range-player {
  background: var(--soft);
  padding: 18px;
  border-radius: 12px;
  margin: 12px 0 18px;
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
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
}
.range-player .text-button {
  width: 100%;
  margin-top: 10px;
}
.range-player [role='status']:empty {
  margin: 0;
}
</style>
