<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { news } from '@/features/news/constants/sampleNews'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import DocumentFeed from '@/features/news/components/DocumentFeed.vue'
import CompanySearch from '@/features/news/components/CompanySearch.vue'
import GuideNote from '@/components/ui/GuideNote.vue'
const route = useRoute(),
  router = useRouter()
const article = computed(() => news.find((item) => item.id === route.params.id))
const symbol = computed(() =>
  typeof route.query.symbol === 'string' ? route.query.symbol : '005930',
)
const feed = ref<InstanceType<typeof DocumentFeed> | null>(null)
const tab = computed(() =>
  route.query.type === 'disclosures'
    ? 'disclosures'
    : route.query.type === 'stories'
      ? 'stories'
      : 'news',
)
const choices = [
  { id: 'news', name: '뉴스' },
  { id: 'disclosures', name: '공시' },
  { id: 'stories', name: '투자 이야기' },
]
function selectTab(type: string) {
  void router.push({ path: '/news', query: { symbol: symbol.value, type } })
}
function selectCompany(company: { symbol: string }) {
  const code = company.symbol
  if (!/^[0-9A-Z]{6}$/.test(code)) return
  if (code === symbol.value && tab.value !== 'stories')
    void feed.value?.refresh()
  void router.push({
    path: '/news',
    query: { symbol: code, type: tab.value === 'stories' ? 'news' : tab.value },
  })
}
</script>
<template>
  <div class="page page-enter">
    <template v-if="route.name === 'article' && article">
      <RouterLink to="/news" class="back-link"
        ><AppIcon name="ArrowLeft" :size="20" />목록으로</RouterLink
      >
      <article class="panel article-detail">
        <span class="badge">교육용 예시 · {{ article.category }}</span>
        <h1>{{ article.title }}</h1>
        <p class="section-caption">{{ article.minutes }}</p>
        <ThreeDIcon kind="news" :size="168" />
        <p class="article-body">{{ article.summary }}</p>
        <GuideNote title="교육용 콘텐츠"
          >실제 뉴스·공시가 아닌 화면 예시예요.</GuideNote
        >
      </article>
    </template>
    <template v-else-if="route.name === 'article'">
      <h1>자료를 찾을 수 없어요</h1>
      <RouterLink to="/news" class="button button-secondary"
        ><AppIcon name="ArrowLeft" />목록으로 돌아가기</RouterLink
      >
    </template>
    <template v-else>
      <div class="page-heading"><h1>뉴스·공시</h1></div>
      <div class="underline-tabs" role="group" aria-label="자료 종류">
        <button
          v-for="choice in choices"
          :key="choice.id"
          :aria-pressed="tab === choice.id"
          @click="selectTab(choice.id)"
        >
          {{ choice.name }}
        </button>
      </div>
      <template v-if="tab !== 'stories'">
        <CompanySearch
          :symbol="symbol"
          :context="route.fullPath"
          @select="selectCompany"
        />
        <div class="panel">
          <DocumentFeed ref="feed" :symbol="symbol" :kind="tab" />
        </div>
      </template>
      <section v-else class="panel">
        <div class="news-intro">
          <ThreeDIcon kind="news" :size="100" />
          <div>
            <h2>투자 기초</h2>
            <p>예시 콘텐츠</p>
          </div>
        </div>
        <RouterLink
          v-for="item in news"
          :key="item.id"
          :to="`/news/${item.id}`"
          class="article-row"
        >
          <div>
            <span class="section-caption"
              >{{ item.category }} · {{ item.minutes }}</span
            >
            <h3>{{ item.title }}</h3>
          </div>
          <AppIcon name="ChevronRight" />
        </RouterLink>
      </section>
    </template>
  </div>
</template>
