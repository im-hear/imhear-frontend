<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { news } from '../domain/market'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import AppIcon from '../components/AppIcon.vue'
const route = useRoute()
const tab = ref('투자 이야기')
const article = computed(() => news.find((item) => item.id === route.params.id))
</script>
<template>
  <div class="page page-enter">
    <template v-if="route.name === 'article' && article"
      ><RouterLink to="/news" class="back-link"
        ><AppIcon name="ArrowLeft" :size="20" />목록으로</RouterLink
      >
      <article class="panel article-detail">
        <span class="badge">교육용 예시 · {{ article.category }}</span>
        <h1>{{ article.title }}</h1>
        <p class="section-caption">ImHear 화면 예시 · {{ article.minutes }}</p>
        <ThreeDIcon kind="news" :size="168" />
        <p class="article-body">{{ article.summary }}</p>
        <div class="status-notice">
          <AppIcon name="CircleHelp" />
          <p>
            실제 발행된 뉴스·공시가 아니에요. 원문과 AI 요약은 데이터 연결 후
            제공해요.
          </p>
        </div>
      </article></template
    ><template v-else-if="route.name === 'article'"
      ><h1>자료를 찾을 수 없어요</h1>
      <RouterLink to="/news" class="text-button"
        >목록으로 돌아가기</RouterLink
      ></template
    ><template v-else
      ><div class="page-heading">
        <h1>뉴스·공시</h1>
        <p>종목의 흐름을 이해하는 데 필요한 이야기</p>
      </div>
      <div class="underline-tabs" role="group" aria-label="자료 종류">
        <button
          v-for="item in ['투자 이야기', '뉴스', '공시']"
          :key="item"
          :aria-pressed="tab === item"
          @click="tab = item"
        >
          {{ item }}
        </button>
      </div>
      <section v-if="tab === '투자 이야기'" class="panel">
        <div class="news-intro">
          <ThreeDIcon kind="news" :size="100" />
          <div>
            <h2>오늘은 하나씩 알아가요</h2>
            <p>쉽게 읽는 투자 기초 · 교육용 예시</p>
          </div>
        </div>
        <RouterLink
          v-for="item in news"
          :key="item.id"
          :to="`/news/${item.id}`"
          class="article-row"
          ><div>
            <span class="section-caption"
              >{{ item.category }} · {{ item.minutes }}</span
            >
            <h3>{{ item.title }}</h3>
            <span class="section-caption">화면 예시</span>
          </div>
          <AppIcon name="ChevronRight"
        /></RouterLink>
      </section>
      <section v-else class="panel empty-state">
        <ThreeDIcon kind="news" :size="144" />
        <h2>{{ tab }} 연결을 준비하고 있어요</h2>
        <p>
          출처와 공개 시각이 확인된 자료를 제공할 예정이에요. 아직 수집된 실제
          자료는 없어요.
        </p>
        <button class="button button-secondary" @click="tab = '투자 이야기'">
          투자 이야기 살펴보기
        </button>
      </section></template
    >
  </div>
</template>
