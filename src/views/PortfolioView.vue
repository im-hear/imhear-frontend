<script setup lang="ts">
import GuideNote from '@/components/ui/GuideNote.vue'
import AccountLoading from '@/features/portfolio/components/AccountLoading.vue'
import AccountConnection from '@/features/portfolio/components/AccountConnection.vue'
import HoldingsList from '@/features/portfolio/components/HoldingsList.vue'
import AccountTime from '@/features/portfolio/components/AccountTime.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading"><h1>내 자산</h1></div>
    <AccountConnection v-slot="{ positions, error }">
      <section class="panel" aria-labelledby="positions-title">
        <div class="section-heading">
          <h2 id="positions-title">
            보유 종목<span v-if="positions">
              {{ positions.holdings.length }}개</span
            >
          </h2>
          <AccountTime v-if="positions" :value="positions.fetchedAt" />
        </div>
        <HoldingsList v-if="positions" :holdings="positions.holdings" />
        <GuideNote
          v-else-if="error"
          icon="CircleAlert"
          title="보유 종목 조회 실패"
          ><span role="status"
            >{{ error }} ‘다시 시도’ 버튼을 눌러 주세요.</span
          ></GuideNote
        >
        <AccountLoading v-else>보유 종목을 불러오고 있어요.</AccountLoading>
      </section>
    </AccountConnection>
    <RouterLink
      class="button button-secondary full-width history-link"
      to="/orders"
      >주문·체결 내역 <AppIcon name="ChevronRight"
    /></RouterLink>
  </div>
</template>

<style scoped>
@media (width < 768px) {
  .history-link {
    max-width: calc(100% - 68px - env(safe-area-inset-right, 0px));
    white-space: normal;
    word-break: keep-all;
  }
}
</style>
