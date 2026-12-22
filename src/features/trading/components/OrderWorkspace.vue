<script setup lang="ts">
import RefreshIcon from '@/components/ui/RefreshIcon.vue'
import AccountLoading from '@/features/portfolio/components/AccountLoading.vue'
import { computed, ref, watch } from 'vue'
import { findStock } from '@/features/stock/utils/stockCatalog'
import OrderQuote from '@/features/stock/components/OrderQuote.vue'
import { formatDecimal } from '@/features/portfolio/utils/formatDecimal'
import { useOrderAccount } from '../composables/useOrderAccount'
import { useOrderExecution } from '../composables/useOrderExecution'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import GuideNote from '@/components/ui/GuideNote.vue'
import OrderTicket from './OrderTicket.vue'
import OrderHistory from './OrderHistory.vue'

defineProps<{
  symbol?: string
  initialSide?: 'BUY' | 'SELL'
  resumeDraftId?: string
  initialTerms?: {
    quantity?: string
    orderType?: 'MARKET' | 'LIMIT'
    limitPrice?: string
  }
}>()
const { accountId, state, pending, load } = useOrderAccount()
const livePrice = ref<string>()
const { submission, busy, error, submit, recheck, reset } = useOrderExecution(
  accountId,
  pending,
  load,
)
const receipt = computed(() => submission.value?.receipt)
const draft = computed(() => submission.value?.draft)
const resultHeading = ref<HTMLElement>()
watch(submission, () => resultHeading.value?.focus(), { flush: 'post' })
const labels = {
  ACCEPTED: '주문 접수',
  REJECTED: '주문 거절',
  UNKNOWN: '결과 미확정',
  SUBMITTING: '전송 중',
}
const rejection = computed(() => {
  switch (receipt.value?.failureCode) {
    case 'ORDER_CAPACITY_EXCEEDED':
      return '주문 가능 금액 또는 수량을 초과했어요.'
    case 'ORDER_DRAFT_EXPIRED':
      return '전송 전에 초안이 만료됐어요.'
    case 'ORDER_PREFLIGHT_UNAVAILABLE':
      return '전송 전 계좌 조회에 실패했어요.'
    default:
      return '이 초안으로 다시 제출할 수 없어요.'
  }
})
const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'medium',
  timeStyle: 'medium',
})
</script>
<template>
  <div class="page order-page">
    <div :class="!symbol && state === 'ready' ? 'sr-only' : 'page-heading'">
      <h1 v-if="submission && symbol">모의주문 제출 기록</h1>
      <h1 v-else-if="symbol">
        {{ findStock(symbol)?.name ?? '종목' }} {{ symbol }}
      </h1>
      <h1 v-else>주문·체결 내역</h1>
      <span class="badge">키움 모의</span>
    </div>
    <OrderQuote
      v-if="symbol && !submission"
      :symbol="symbol"
      @price="livePrice = $event"
    />
    <section v-if="state !== 'ready'" class="panel order-info">
      <AccountLoading v-if="state === 'loading'">
        계좌와 처리 중인 주문을 확인하고 있어요.
      </AccountLoading>
      <template v-else-if="state === 'login'">
        <h2>로그인이 필요해요</h2>
        <p>이미 제출했다면 로그인 후 주문·체결 내역에서 먼저 확인해 주세요.</p>
        <RouterLink to="/login" class="button button-primary"
          >로그인하기</RouterLink
        >
      </template>
      <template v-else-if="state === 'passkey'">
        <h2>패스키를 먼저 등록해 주세요</h2>
        <RouterLink to="/security" class="button button-primary"
          ><ThreeDIcon kind="passkey" :size="28" />보안 설정으로
          이동</RouterLink
        >
      </template>
      <template v-else>
        <h2>
          {{
            state === 'unlinked'
              ? '연결된 모의계좌가 없어요'
              : '계좌나 미확정 주문을 확인하지 못했어요'
          }}
        </h2>
        <button class="button button-secondary" @click="load">
          계좌 다시 확인
        </button>
      </template>
    </section>
    <section v-else-if="submission" class="panel order-info" :aria-busy="busy">
      <h2 ref="resultHeading" tabindex="-1" aria-live="polite">
        {{
          receipt
            ? labels[receipt.status]
            : busy
              ? '제출 기록 확인 중'
              : '결과 미확정'
        }}
      </h2>
      <p v-if="receipt?.status === 'ACCEPTED'">
        키움 모의투자에서 주문을 접수했어요. 주문·체결 내역에서 주문번호와 체결
        수량을 확인해 주세요.
      </p>
      <p v-else-if="receipt?.status === 'REJECTED'">{{ rejection }}</p>
      <p v-else-if="receipt?.status === 'SUBMITTING'">
        키움 모의투자의 접수 결과를 기다리고 있어요.
      </p>
      <p v-else>
        키움 주문번호가 아직 확인되지 않았어요. 주문·체결 내역에서 확인해
        주세요.
      </p>
      <GuideNote
        v-if="receipt?.status !== 'ACCEPTED' && receipt?.status !== 'REJECTED'"
        icon="CircleAlert"
        title="같은 주문을 다시 제출하지 마세요"
      >
        제출 기록을 다시 확인해 주세요. 결과가 계속 불분명하면 키움 모의투자
        주문 내역과 대조해 주세요.
      </GuideNote>
      <dl
        class="detail-list"
        :tabindex="draft ? 0 : undefined"
        :data-narration="
          draft
            ? `${receipt ? labels[receipt.status] : busy ? '제출 기록 확인 중' : '결과 미확정'}. ${findStock(draft.symbol)?.name ?? draft.symbol}, ${draft.orderType === 'LIMIT' ? '지정가 ' + (draft.limitPrice ? formatDecimal(draft.limitPrice) + '원' : '미확인') : '시장가'} ${draft.side === 'BUY' ? '매수' : '매도'} ${formatDecimal(draft.quantity)}주.`
            : undefined
        "
      >
        <div>
          <dt>모의계좌</dt>
          <dd>연결 ID · {{ accountId.slice(-6) }}</dd>
        </div>
        <template v-if="draft">
          <div>
            <dt>종목</dt>
            <dd>{{ findStock(draft.symbol)?.name }} {{ draft.symbol }}</dd>
          </div>
          <div>
            <dt>주문 조건</dt>
            <dd>
              {{ draft.orderType === 'LIMIT' ? '지정가' : '시장가' }}
              {{ draft.side === 'BUY' ? '매수' : '매도' }}
              {{ formatDecimal(draft.quantity) }}주
            </dd>
          </div>
          <div v-if="draft.limitPrice">
            <dt>지정가</dt>
            <dd>{{ formatDecimal(draft.limitPrice) }}원</dd>
          </div>
        </template>
        <div v-if="receipt?.orderNumber">
          <dt>주문번호</dt>
          <dd>{{ receipt.orderNumber }}</dd>
        </div>
        <div v-if="receipt">
          <dt>기록 시각</dt>
          <dd>{{ clock.format(new Date(receipt.updatedAt)) }} KST</dd>
        </div>
      </dl>
      <p v-if="error" class="error-text" role="alert">{{ error }}</p>
      <button :disabled="busy" class="refresh-action" @click="recheck">
        <RefreshIcon :spinning="busy" />제출 기록 다시 확인
      </button>
      <RouterLink class="button button-secondary" to="/assets"
        >내 자산 보기</RouterLink
      >
      <RouterLink v-if="symbol" class="button button-secondary" to="/orders"
        >주문·체결 내역 보기</RouterLink
      >
    </section>
    <template v-else-if="symbol && initialSide">
      <OrderTicket
        :live-price="livePrice"
        :account-id="accountId"
        :symbol="symbol"
        :initial-side="initialSide"
        :resume-draft-id="resumeDraftId"
        :initial-terms="initialTerms"
        :approving="busy"
        :approval-error="error"
        @submit="submit"
        @reset="reset"
        @access-lost="load"
      />
      <RouterLink class="back-link" :to="'/stocks/' + symbol"
        ><AppIcon name="ArrowLeft" />종목으로 돌아가기</RouterLink
      >
    </template>
    <template v-if="state === 'ready' && !symbol">
      <OrderHistory
        :key="accountId"
        :account-id="accountId"
        @access-lost="load"
      />
      <RouterLink to="/search" class="browse">종목 살펴보기</RouterLink>
    </template>
  </div>
</template>
<style scoped>
.order-info {
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr);
}
.order-info :is(h2, p, dl) {
  margin: 0;
}
.order-info dt {
  overflow-wrap: anywhere;
}
.browse {
  display: block;
  width: fit-content;
  margin: 20px auto;
  padding: 12px;
  color: var(--brand);
  font-weight: 600;
}
.back-link {
  margin-top: 20px;
}
</style>
