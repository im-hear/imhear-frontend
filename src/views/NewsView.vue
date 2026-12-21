<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DocumentTabs from '@/features/news/components/DocumentTabs.vue'
import DocumentFeed from '@/features/news/components/DocumentFeed.vue'
import CompanySearch from '@/features/news/components/CompanySearch.vue'
const route = useRoute(),
  router = useRouter()
const symbol = computed(() =>
  typeof route.query.symbol === 'string' ? route.query.symbol : '005930',
)
const feed = ref<InstanceType<typeof DocumentFeed> | null>(null)
const tab = computed(() =>
  route.query.type === 'disclosures' ? 'disclosures' : 'news',
)
function selectTab(type: string) {
  void router.push({ path: '/news', query: { symbol: symbol.value, type } })
}
function selectCompany(company: { symbol: string }) {
  const code = company.symbol
  if (!/^[0-9A-Z]{6}$/.test(code)) return
  if (code === symbol.value) void feed.value?.refresh()
  void router.push({
    path: '/news',
    query: { symbol: code, type: tab.value },
  })
}
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading"><h1>뉴스·공시</h1></div>
    <DocumentTabs :kind="tab" @select="selectTab" />
    <CompanySearch
      :symbol="symbol"
      :context="route.fullPath"
      @select="selectCompany"
    />
    <div class="panel">
      <DocumentFeed ref="feed" :symbol="symbol" :kind="tab" />
    </div>
  </div>
</template>
