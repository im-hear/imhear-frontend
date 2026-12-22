<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'

type Bar = {
  open: number | string
  high: number | string
  low: number | string
  close: number | string
}
const props = defineProps<{
  bars: Bar[]
  selected: number
  label: string
  dateAt: (i: number) => string
}>()
const emit = defineEmits<{ choose: [index: number] }>()
const viewport = ref<HTMLDivElement>()
const width = ref(0)
const left = ref(0)
const count = computed(() => props.bars.length)
const slots = computed(() => Math.min(52, count.value))
const step = computed(() => width.value / Math.max(1, slots.value))
const start = computed(() =>
  Math.max(
    0,
    Math.min(
      count.value - slots.value,
      Math.round(left.value / (step.value || 1)),
    ),
  ),
)
const end = computed(() => start.value + slots.value)
const visible = computed(() => props.bars.slice(start.value, end.value))
const high = computed(() =>
  Math.max(...visible.value.map((b) => Number(b.high))),
)
const low = computed(() => Math.min(...visible.value.map((b) => Number(b.low))))
function y(value: number | string) {
  return high.value === low.value
    ? 110
    : 16 + (188 * (high.value - Number(value))) / (high.value - low.value)
}
function reveal() {
  const el = viewport.value
  if (!el || !step.value) return
  const x = props.selected * step.value
  if (x < el.scrollLeft) el.scrollLeft = x
  else if (x + step.value > el.scrollLeft + el.clientWidth)
    el.scrollLeft = x + step.value - el.clientWidth
  left.value = el.scrollLeft
}
const resize = new ResizeObserver(() => {
  width.value = viewport.value?.clientWidth ?? 0
})
onMounted(() => resize.observe(viewport.value!))
onBeforeUnmount(() => resize.disconnect())
watch(
  [width, count],
  (_, [oldWidth, oldCount]) => {
    const el = viewport.value
    if (!el) return
    const oldStep = oldWidth / Math.max(1, Math.min(52, oldCount))
    const atEnd = left.value + oldWidth >= oldCount * oldStep - 1
    el.scrollLeft =
      !oldStep || atEnd ? el.scrollWidth : (left.value / oldStep) * step.value
    left.value = el.scrollLeft
  },
  { flush: 'post' },
)
watch(() => props.selected, reveal, { flush: 'post' })
let drag: { x: number; left: number } | undefined
function down(e: PointerEvent) {
  if (e.button !== 0 || e.pointerType !== 'mouse') return
  drag = { x: e.clientX, left: viewport.value!.scrollLeft }
  viewport.value!.setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (drag) viewport.value!.scrollLeft = drag.left + drag.x - e.clientX
}
function pick(e: PointerEvent) {
  const el = viewport.value!
  const moved = drag && Math.abs(e.clientX - drag.x) > 4
  drag = undefined
  if (moved || e.button !== 0 || !step.value) return
  const i = Math.floor(
    (el.scrollLeft + e.clientX - el.getBoundingClientRect().left) / step.value,
  )
  if (i >= 0 && i < count.value) emit('choose', i)
}
</script>

<template>
  <div class="window">
    <div class="chart-time-labels">
      <span>최고 {{ high.toLocaleString('ko-KR') }}원</span
      ><span>최저 {{ low.toLocaleString('ko-KR') }}원</span>
    </div>
    <div
      ref="viewport"
      class="scroll"
      role="region"
      tabindex="0"
      :aria-label="
        label + ' 봉 차트. 좌우 스크롤로 이전 구간을 탐색할 수 있어요.'
      "
      @scroll="left = viewport!.scrollLeft"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="pick"
      @pointercancel="drag = undefined"
      @lostpointercapture="drag = undefined"
    >
      <div :style="{ width: count * step + 'px' }">
        <svg
          class="chart-svg"
          aria-hidden="true"
          :width="width"
          :style="{ width: width + 'px' }"
        >
          <line
            v-for="i in 5"
            :key="i"
            x1="0"
            x2="100%"
            :y1="16 + (i - 1) * 47"
            :y2="16 + (i - 1) * 47"
            class="chart-grid"
          />
          <g
            v-for="(b, i) in visible"
            :key="start + i"
            :transform="
              'translate(' + ((start + i + 0.5) * step - left) + ',0)'
            "
          >
            <rect
              v-if="start + i === selected"
              :width="step"
              :x="-step / 2"
              height="220"
              fill="var(--muted)"
              opacity=".14"
            />
            <line
              v-if="start + i === selected"
              class="chart-selection"
              y1="0"
              y2="220"
            />
            <g
              :class="
                Number(b.close) > Number(b.open)
                  ? 'candle-up'
                  : Number(b.close) < Number(b.open)
                    ? 'candle-down'
                    : 'flat'
              "
            >
              <line :y1="y(b.high)" :y2="y(b.low)" />
              <rect
                :x="-Math.min(step * 0.34, 16)"
                :width="Math.min(step * 0.68, 32)"
                :y="Math.min(y(b.open), y(b.close))"
                :height="Math.max(1.5, Math.abs(y(b.close) - y(b.open)))"
              />
            </g>
          </g>
        </svg>
      </div>
    </div>
    <div class="chart-time-labels">
      <span>{{ dateAt(start) }}</span><span v-if="end - 1 !== start">{{
        dateAt(end - 1)
      }}</span>
    </div>
    <p class="section-caption">
      수집된 봉 {{ start + 1 }}–{{ end }} / {{ count }}개<span
        v-if="count > slots"
      >
        · 좌우로 밀어 탐색</span
      >
    </p>
  </div>
</template>

<style scoped>
.window {
  min-width: 0;
  margin-top: 16px;
}
.scroll {
  overflow-x: auto;
  cursor: grab;
  user-select: none;
  touch-action: pan-x pan-y pinch-zoom;
}
.scroll:active {
  cursor: grabbing;
}
.chart-svg {
  display: block;
  position: sticky;
  left: 0;
  height: 220px;
  min-height: 0;
  margin: 0;
  overflow: hidden;
  pointer-events: none;
}
.candle-up {
  fill: var(--up);
  stroke: var(--up);
}
.candle-down {
  fill: var(--down);
  stroke: var(--down);
}
.flat {
  fill: var(--muted);
  stroke: var(--muted);
}
rect {
  stroke: none;
}
.chart-time-labels {
  flex-wrap: wrap;
  gap: 2px 8px;
}
</style>
