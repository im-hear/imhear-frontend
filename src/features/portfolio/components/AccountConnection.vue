<script setup lang="ts">
import RefreshIcon from '@/components/ui/RefreshIcon.vue'
import AccountLoading from './AccountLoading.vue'
import AccountTime from './AccountTime.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import { usePortfolio } from '../composables/usePortfolio'
import { formatDecimal } from '../utils/formatDecimal'
const wonCoinUrl = `${import.meta.env.BASE_URL}assets/illustrations/won-coin.svg`
defineProps<{ heading?: 'h1' | 'h2' }>()
const slots = defineSlots<{
  default?(props: {
    positions: import('../api/accounts').AccountHoldings | undefined
    error: string
  }): unknown
}>()
const { state, busy, balance, positions, error, load } = usePortfolio(
  !!slots.default,
)
const labels = {
  loading: '계좌를 확인하고 있어요.',
  login: '로그인하면 연결된 모의계좌를 확인할 수 있어요.',
  passkey: '계좌 이용 전 간편인증을 등록해 주세요.',
  unlinked: '연결된 모의계좌가 없어요. 관리자에게 계좌 연결을 요청해 주세요.',
  error: '',
  connected: '',
}
</script>
<template>
  <section
    class="panel account-card"
    aria-labelledby="account-connection-title"
  >
    <div class="account-card-heading">
      <ThreeDIcon kind="wallet" :size="44" />
      <component :is="heading ?? 'h2'" id="account-connection-title"
        >내 계좌</component
      >
      <span class="badge">키움 모의계좌</span>
    </div>
    <template v-if="balance">
      <dl
        class="summary"
        tabindex="0"
        :data-narration="`모의계좌 자산평가금액 ${formatDecimal(balance.balance.totalEvaluation)}원, 예수금 ${formatDecimal(balance.balance.cashBalance)}원입니다.`"
      >
        <div>
          <dt>자산평가금액</dt>
          <dd>{{ formatDecimal(balance.balance.totalEvaluation) }}원</dd>
        </div>
        <div>
          <dt>예수금</dt>
          <dd>{{ formatDecimal(balance.balance.cashBalance) }}원</dd>
        </div>
      </dl>
    </template>
    <AccountLoading v-else-if="state === 'loading'">{{
      labels.loading
    }}</AccountLoading>
    <p
      v-else
      class="account-card-description"
      role="status"
      tabindex="0"
      :data-narration="labels[state] || error"
    >
      {{ labels[state] || error }}
    </p>
    <RouterLink
      v-if="state === 'login'"
      to="/login"
      class="button button-secondary account-action"
      >로그인하기<AppIcon name="ChevronRight" :size="18"
    /></RouterLink>
    <RouterLink
      v-else-if="state === 'passkey'"
      to="/security"
      class="button button-secondary account-action"
      ><ThreeDIcon kind="passkey" :size="28" />간편인증 설정<AppIcon
        name="ChevronRight"
        :size="18"
    /></RouterLink>
    <div v-else class="actions">
      <AccountTime v-if="balance" :value="balance.fetchedAt" />
      <button
        type="button"
        class="refresh-action"
        :disabled="busy"
        :aria-busy="busy"
        :title="busy ? '조회 중' : error ? '다시 시도' : '새로고침'"
        @click="load"
      >
        <RefreshIcon :spinning="busy" />
        <span :class="{ 'sr-only': balance && !error }">{{
          busy ? '조회 중' : error ? '다시 시도' : '새로고침'
        }}</span>
      </button>
      <RouterLink
        v-if="balance && !slots.default"
        to="/assets"
        class="button button-secondary account-action"
      >
        <img :src="wonCoinUrl" width="32" height="32" alt="" />
        내 자산 보기
        <AppIcon name="ChevronRight" :size="18" />
      </RouterLink>
    </div>
  </section>
  <slot v-if="balance" :positions="positions" :error="error" />
</template>
<style scoped>
.summary {
  display: grid;
  gap: 16px;
  margin: 24px 0 14px;
  font-variant-numeric: tabular-nums;
}
.summary dt {
  color: var(--muted);
  font-size: 1.0625rem;
}
.summary dd {
  margin: 0;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.summary div:first-child dd {
  font-size: clamp(1.55rem, 5vw, 2rem);
  letter-spacing: -0.03em;
  line-height: 1.4;
}
.summary div + div,
.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 12px;
}
.actions {
  border-top: 1px solid var(--line);
  margin-top: 16px;
  padding-top: 12px;
  justify-content: flex-end;
}
.actions time {
  flex: 1 1 8rem;
  font-size: 0.875rem;
  text-wrap: balance;
}
.account-action {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  overflow-wrap: anywhere;
}
.actions .account-action {
  width: 100%;
  padding-inline: 12px;
}
</style>
