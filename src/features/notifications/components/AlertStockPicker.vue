<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import StockLogo from '@/features/stock/components/StockLogo.vue'
import { findStock, stocks } from '@/features/stock/utils/stockCatalog'

const symbol = defineModel<string>({ required: true })
const emit = defineEmits<{ reselect: [] }>()
const props = defineProps<{ disabled?: boolean }>()
const selected = computed(() => findStock(symbol.value))
const id = useId()
const trigger = ref<HTMLButtonElement>()
const list = ref<HTMLElement>()
const active = ref(-1)
const open = computed(() => active.value >= 0)
const above = ref(false)
function close() {
  active.value = -1
}
watch(() => props.disabled, close)
function move(index: number) {
  if (!open.value && trigger.value) {
    const bounds = trigger.value.getBoundingClientRect()
    above.value =
      window.innerHeight - bounds.bottom < 290 &&
      bounds.top > window.innerHeight - bounds.bottom
  }
  active.value = Math.max(0, Math.min(index, stocks.length - 1))
  void nextTick(() =>
    list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }),
  )
}
function show() {
  trigger.value?.focus({ preventScroll: true })
  move(stocks.findIndex((stock) => stock.symbol === symbol.value))
}
function choose(index: number) {
  const stock = stocks[index]
  if (stock?.symbol === symbol.value) emit('reselect')
  else if (stock) symbol.value = stock.symbol
  close()
  trigger.value?.focus({ preventScroll: true })
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    close()
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!open.value) show()
    else move(active.value + (event.key === 'ArrowDown' ? 1 : -1))
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    move(event.key === 'Home' ? 0 : stocks.length - 1)
  } else if (open.value && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault()
    choose(active.value)
  }
}
</script>
<template>
  <div class="form-field picker">
    <label :id="id + '-label'" :for="id">종목</label>
    <button
      :id="id"
      ref="trigger"
      type="button"
      role="combobox"
      :aria-expanded="open"
      :aria-controls="id + '-list'"
      :aria-activedescendant="open ? id + '-' + active : undefined"
      :disabled="disabled"
      @keydown="keydown"
      @blur="close"
      @click="open ? close() : show()"
    >
      <template v-if="selected">
        <StockLogo :stock="selected" :size="32" />
        <span
          >{{ selected.name }}<small>{{ selected.symbol }}</small></span
        >
      </template>
      <AppIcon name="ChevronDown" :size="18" />
    </button>
    <div
      v-show="open"
      :id="id + '-list'"
      ref="list"
      role="listbox"
      :aria-labelledby="id + '-label'"
      :class="{ above }"
      @mousedown.prevent
    >
      <div
        v-for="(stock, index) in stocks"
        :id="id + '-' + index"
        :key="stock.symbol"
        role="option"
        :aria-selected="symbol === stock.symbol"
        :class="{ active: active === index }"
        @click="choose(index)"
      >
        <StockLogo :stock="stock" :size="32" />
        <span
          >{{ stock.name }}<small>{{ stock.symbol }}</small></span
        >
        <AppIcon v-if="symbol === stock.symbol" name="Check" :size="18" />
      </div>
    </div>
  </div>
</template>
<style scoped>
.picker {
  align-self: start;
  position: relative;
  min-width: 0;
}
button,
[role='option'] {
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  min-height: 56px;
  padding: 6px 12px;
  cursor: pointer;
  line-height: 1.3;
}
button {
  border: 1px solid var(--control-line);
  border-radius: 12px;
  background: var(--surface);
  color: var(--ink);
}
button:disabled {
  cursor: default;
  opacity: 0.65;
}
span:not(.stock-logo) {
  flex: 1;
  overflow-wrap: anywhere;
}
small {
  display: block;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
svg {
  flex: none;
  color: var(--focus);
}
[role='listbox'] {
  position: absolute;
  z-index: 12;
  inset: calc(100% + 6px) 0 auto;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: var(--shadow);
  max-height: min(290px, 40dvh);
  overflow: auto;
  overscroll-behavior: contain;
}
[role='listbox'].above {
  top: auto;
  bottom: calc(100% + 4px);
}
[role='option'] {
  border-radius: 10px;
  padding-inline: 8px;
}
[role='option']:hover {
  background: var(--soft);
}
[role='option'].active {
  background: var(--blue-soft);
  color: var(--focus);
  outline: 1px solid var(--focus);
  outline-offset: -1px;
}
</style>
