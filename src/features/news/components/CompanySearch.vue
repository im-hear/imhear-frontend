<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'

import { computed, ref, useId, watch } from 'vue'
import { useCompanySearch } from '@/features/news/composables/useCompanySearch'
import type { CompanyCandidate } from '@/features/news/api/documents.api'
const props = defineProps<{ symbol: string; context: string }>()
const emit = defineEmits<{
  select: [company: { symbol: string; companyName?: string }]
}>()
const query = ref(props.symbol),
  enabled = ref(false),
  composing = ref(false)
const input = ref<HTMLInputElement | null>(null),
  chosen = ref<CompanyCandidate | null>(null)
const id = useId()
const { results, loading, error, search } = useCompanySearch(query, enabled)
let submitGeneration = 0
function cancelAutoSelect() {
  submitGeneration++
}
watch(
  () => props.context,
  () => {
    cancelAutoSelect()
    enabled.value = false
  },
)
watch(
  () => props.symbol,
  (symbol) => {
    enabled.value = false
    if (chosen.value?.symbol !== symbol) {
      query.value = symbol
      chosen.value = null
    }
  },
)
function typed(event: Event) {
  if (composing.value || (event instanceof InputEvent && event.isComposing))
    return
  enabled.value = true
}
function compositionStart() {
  composing.value = true
  enabled.value = false
}
function compositionEnd() {
  composing.value = false
  enabled.value = true
}
function choose(company: { symbol: string; companyName?: string }) {
  enabled.value = false
  chosen.value = company.companyName
    ? { symbol: company.symbol, companyName: company.companyName }
    : null
  query.value = company.companyName ?? company.symbol
  emit('select', company)
  input.value?.focus({ preventScroll: true })
}
function key(value: string) {
  return value.normalize('NFKC').replace(/\s+/g, '').toLocaleLowerCase('ko-KR')
}
async function submit() {
  if (composing.value) return
  const generation = ++submitGeneration
  const submitted = query.value.normalize('NFKC').trim()
  if (/^\d{6}$/.test(submitted)) {
    choose({ symbol: submitted })
    return
  }
  enabled.value = true
  const matches = await search()
  if (
    !matches ||
    generation !== submitGeneration ||
    !enabled.value ||
    query.value.normalize('NFKC').trim() !== submitted
  )
    return
  const exact = matches.items.filter(
    (company) => key(company.companyName) === key(submitted),
  )
  if (!matches.hasMore && (exact.length === 1 || matches.items.length === 1))
    choose(exact.length === 1 ? exact[0]! : matches.items[0]!)
}
const status = computed(() => {
  if (!enabled.value || composing.value || !query.value.trim()) return ''
  if (loading.value) return '회사를 검색하고 있어요.'
  if (error.value) return error.value
  if (!results.value) return ''
  if (!results.value.items.length)
    return '일치하는 회사가 없어요. 이름이나 코드를 확인해주세요.'
  return results.value.hasMore
    ? '검색 결과 ' +
        results.value.items.length +
        '개 이상. 회사명을 더 입력하거나 목록에서 선택해주세요.'
    : '검색 결과 ' +
        results.value.items.length +
        '개. 목록에서 선택할 수 있어요.'
})
</script>
<template>
  <form
    class="panel company-search"
    @submit.prevent="submit"
    @focusout="cancelAutoSelect"
  >
    <label :for="id + '-query'">회사명 또는 종목 코드</label>
    <input
      :id="id + '-query'"
      ref="input"
      v-model="query"
      name="query"
      type="search"
      required
      maxlength="100"
      autocomplete="off"
      autocapitalize="none"
      spellcheck="false"
      placeholder="예: 삼성전자, 005930"
      :aria-describedby="id + '-status'"
      :aria-controls="id + '-results'"
      @input="typed"
      @compositionstart="compositionStart"
      @compositionend="compositionEnd"
      @keydown.esc="enabled = false"
    />
    <button class="button button-primary" type="submit">검색</button>
    <div :id="id + '-results'" class="company-search-results">
      <p
        :id="id + '-status'"
        class="section-caption company-search-status"
        role="status"
        aria-atomic="true"
      >
        {{ status }}
      </p>
      <ul
        v-if="enabled && results?.items.length"
        class="company-choice-list"
        aria-label="회사 검색 결과"
      >
        <li v-for="company in results.items" :key="company.symbol">
          <button type="button" class="company-choice" @click="choose(company)">
            <strong>{{ company.companyName }}</strong>{{ ' '
            }}<span class="section-caption numeric">{{ company.symbol }}</span
            ><span class="choice-action"
              >선택<AppIcon name="ChevronRight"
            /></span>
          </button>
        </li>
      </ul>
    </div>
  </form>
</template>
<style scoped>
.company-search {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  min-width: 0;
}
.company-search label,
.company-search-results {
  grid-column: 1/-1;
}
.company-search label {
  font-weight: 650;
}
.company-search input {
  min-width: 0;
  width: 100%;
  min-height: 54px;
  padding: 12px;
  border: 1px solid var(--control-line);
  border-radius: 12px;
  background: var(--surface);
  color: var(--ink);
  font-size: 1.125rem;
}
.company-search > .button {
  min-width: 72px;
}
.company-search-status {
  margin: 0;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.company-choice-list {
  list-style: none;
  padding: 0;
  margin: 8px 0 0;
}
.company-choice-list li + li {
  margin-top: 8px;
}
.choice-action {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 650;
  color: var(--focus);
}
@media (max-width: 26rem) {
  .company-search input,
  .company-search > .button {
    grid-column: 1/-1;
  }
}
.company-choice {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  align-items: center;
  justify-content: space-between;
  text-align: left;
  width: 100%;
  min-height: 56px;
  padding: 12px 8px;
  border: 1px solid var(--control-line);
  border-radius: 12px;
  background: transparent;
  color: var(--ink);
  font-size: 1.125rem;
}
.company-choice strong {
  overflow-wrap: anywhere;
  min-width: 0;
}
.company-choice:hover {
  background: var(--soft);
}
</style>
