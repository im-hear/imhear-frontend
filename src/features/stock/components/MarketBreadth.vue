<script setup lang="ts">
import { computed } from 'vue'
import type { RankingRow } from '../api/board'

const props = defineProps<{ rows: RankingRow[] }>()
const groups = computed(() => [
  {
    label: '상승',
    tone: 'up',
    count: props.rows.filter((r) => r.rate > 0).length,
  },
  {
    label: '보합',
    tone: 'flat',
    count: props.rows.filter((r) => r.rate === 0).length,
  },
  {
    label: '하락',
    tone: 'down',
    count: props.rows.filter((r) => r.rate < 0).length,
  },
])
</script>

<template>
  <section class="panel breadth" aria-labelledby="breadth-title">
    <div class="section-heading">
      <h2 id="breadth-title">종목 등락 현황</h2>
      <span class="scope">실시간 차트 {{ rows.length }}종목</span>
    </div>
    <div class="distribution" aria-hidden="true">
      <span
        v-for="group in groups"
        v-show="group.count"
        :key="group.tone"
        :class="group.tone"
        :style="{ flex: group.count }"
      />
    </div>
    <dl>
      <div v-for="group in groups" :key="group.tone" :class="group.tone">
        <dt>{{ group.label }}</dt>
        <dd>{{ group.count }}개</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
@media (width < 1180px) {
  .breadth {
    display: none;
  }
}
html[data-large-text='true'] .breadth {
  display: none;
}
.scope {
  font-size: 0.9375rem;
  color: var(--muted);
}
.distribution,
dl,
dl div {
  display: flex;
}
.distribution {
  gap: 4px;
  margin: 20px 0 12px;
}
.distribution span {
  height: 12px;
  border-radius: 6px;
  background: currentColor;
}
.up {
  color: var(--up);
}
.flat {
  color: var(--muted);
}
.down {
  color: var(--down);
}
dl {
  margin: 0;
  justify-content: space-between;
}
dl div {
  align-items: baseline;
  gap: 8px;
  font-weight: 600;
}
dd {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
}
</style>
