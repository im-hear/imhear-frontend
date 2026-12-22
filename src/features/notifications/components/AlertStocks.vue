<script setup lang="ts">
import { computed } from 'vue'
import StockLogo from '@/features/stock/components/StockLogo.vue'
import { findStock } from '@/features/stock/utils/stockCatalog'

const props = defineProps<{ codes: string[]; label: string }>()
const companies = computed(() =>
  props.codes.map((code) => ({ code, stock: findStock(code) })),
)
</script>
<template>
  <div class="targets" tabindex="0" data-narration>
    <h3>
      {{ label }} <span>{{ codes.length }}개</span>
    </h3>
    <ul v-if="codes.length" :aria-label="label">
      <li v-for="{ code, stock } in companies" :key="code">
        <StockLogo v-if="stock" :stock="stock" :size="34" />
        <div>
          <strong>{{ stock?.name ?? code }}</strong><small v-if="stock">{{
            code
          }}</small>
        </div>
      </li>
    </ul>
  </div>
</template>
<style scoped>
.targets {
  margin-block: 1rem;
}
h3 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.95rem;
  color: var(--muted);
  margin: 0 0 0.65rem;
}
h3 span {
  color: var(--focus);
  font-weight: 800;
}
ul {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
  gap: 0.6rem;
  padding: 0;
  margin: 0;
}
li {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  border-radius: 1rem;
  background: var(--soft);
  padding: 0.85rem 0.75rem;
  overflow-wrap: anywhere;
}
strong,
small {
  display: block;
  line-height: 1.45;
}
strong {
  font-size: 1rem;
  word-break: keep-all;
}
small {
  font-variant-numeric: tabular-nums;
  color: var(--muted);
  font-size: 0.85rem;
}
</style>
