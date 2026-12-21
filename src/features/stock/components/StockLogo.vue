<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Stock } from '@/features/stock/types/stock.types'

const props = defineProps<{
  stock: Pick<Stock, 'symbol' | 'initial' | 'color'>
  size?: number
}>()
const logos = ['005930', '000660', '035420', '005380', '035720', '373220']
const failed = ref<string>()
const src = computed(() => {
  const { symbol } = props.stock
  return logos.includes(symbol) && failed.value !== symbol
    ? `/assets/stocks/${symbol}.png`
    : undefined
})
</script>

<template>
  <span
    class="stock-logo"
    :class="size ? 'fixed-size' : 'company-mark'"
    :style="{
      width: size ? size + 'px' : undefined,
      height: size ? size + 'px' : undefined,
      backgroundColor: src ? undefined : stock.color,
    }"
    aria-hidden="true"
  >
    <img
      v-if="src"
      :key="src"
      :src="src"
      alt=""
      width="480"
      height="480"
      @error="failed = stock.symbol"
    />
    <template v-else>{{ stock.initial }}</template>
  </span>
</template>

<style scoped>
.stock-logo {
  flex: none;
  overflow: hidden;
  border-radius: 50%;
}
.fixed-size {
  display: inline-grid;
  place-items: center;
  color: white;
  font-size: 0.875rem;
  font-weight: 700;
}
img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
