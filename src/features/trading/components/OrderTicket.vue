<script setup lang="ts">
import { ref, watch } from 'vue'
import { formatDecimal as number } from '@/features/portfolio/utils/formatDecimal'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useOrderDraft } from '../composables/useOrderDraft'
const props = defineProps<{ symbol: string; initialSide: 'BUY' | 'SELL' }>()
const {
  state,
  side,
  orderType,
  price,
  quantity,
  capacity,
  draft,
  expired,
  busy,
  error,
  validPrice,
  validQuantity,
  exceeds,
  canCreate,
  edit,
  retry,
  lookup,
  create,
  check,
} = useOrderDraft(props.symbol, props.initialSide)
const heading = ref<HTMLElement>()
const rechecked = ref(false)
watch(
  draft,
  (next, old) => {
    rechecked.value = !!next && !!old
    if (!!next !== !!old) heading.value?.focus()
  },
  { flush: 'post' },
)
const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})
const time = (iso: string) => clock.format(new Date(iso))
</script>
<template>
  <section class="panel ticket" :aria-busy="busy">
    <p v-if="state === 'loading'" role="status">모의계좌를 확인하고 있어요.</p>
    <template v-else-if="state === 'login'">
      <h2>로그인이 필요해요</h2>
      <p>로그인 후 연결된 모의계좌의 주문 한도를 확인할 수 있어요.</p>
      <RouterLink to="/login" class="button button-primary"
        >로그인하기</RouterLink
      >
    </template>
    <template v-else-if="state === 'passkey'">
      <h2>패스키를 먼저 등록해 주세요</h2>
      <RouterLink to="/security" class="button button-primary"
        >보안 설정으로 이동</RouterLink
      >
    </template>
    <template v-else-if="state !== 'ready'">
      <h2>
        {{
          state === 'unlinked'
            ? '연결된 모의계좌가 없어요'
            : '계좌 확인이 필요해요'
        }}
      </h2>
      <button class="button button-secondary" @click="retry">
        계좌 다시 확인
      </button>
    </template>
    <template v-else-if="!draft">
      <h2 ref="heading" tabindex="-1">주문 조건</h2>
      <div role="radiogroup" aria-label="매매 구분" class="choices">
        <label
          ><input
            v-model="side"
            type="radio"
            name="side"
            value="BUY"
            :disabled="busy"
          />매수</label
        >
        <label
          ><input
            v-model="side"
            type="radio"
            name="side"
            value="SELL"
            :disabled="busy"
          />매도</label
        >
      </div>
      <div role="radiogroup" aria-label="가격 유형" class="choices">
        <label
          ><input
            v-model="orderType"
            type="radio"
            name="type"
            value="LIMIT"
            :disabled="busy"
          />지정가</label
        >
        <label
          ><input
            v-model="orderType"
            type="radio"
            name="type"
            value="MARKET"
            :disabled="busy"
          />시장가</label
        >
      </div>
      <label v-if="orderType === 'LIMIT'" class="form-field"
        >지정가 (원)
        <input
          v-model="price"
          inputmode="numeric"
          autocomplete="off"
          placeholder="1주당 가격 입력"
          :disabled="busy"
          :aria-invalid="!!price && !validPrice"
        />
      </label>
      <p v-else class="fine-print">
        서버에서 조회한 현재가를 기준으로 계산해요. 시세에 따라 예상 금액이
        달라질 수 있어요.
        <span v-if="side === 'BUY'"
          >매수 가능 수량은 당일 상한가를 기준으로 정해요.</span
        >
      </p>
      <p v-if="!validPrice && price" class="error-text" role="alert">
        지정가는 1원 이상, 12자리 이내의 숫자로 입력해 주세요.
      </p>
      <button
        class="button button-secondary"
        :disabled="busy || !validPrice"
        @click="lookup"
      >
        주문 가능 금액·수량 조회
      </button>
      <div aria-live="polite">
        <div v-if="capacity" class="limits">
          <dl class="detail-list">
            <div>
              <dt>
                {{ side === 'BUY' ? '매수 가능 금액' : '매도 가능 환산액' }}
              </dt>
              <dd>{{ number(capacity.availableAmount) }}원</dd>
            </div>
            <div>
              <dt>{{ side === 'BUY' ? '매수' : '매도' }} 가능 수량</dt>
              <dd>{{ number(capacity.availableQuantity) }}주</dd>
            </div>
            <div>
              <dt>기준가</dt>
              <dd>{{ number(capacity.referencePrice) }}원</dd>
            </div>
          </dl>
          <p class="fine-print">{{ time(capacity.fetchedAt) }} KST 조회</p>
        </div>
      </div>
      <div class="form-field">
        <label for="order-quantity">주문 수량</label>
        <div class="quantity-control">
          <button
            class="icon-button"
            aria-label="수량 1주 줄이기"
            :disabled="busy || !validQuantity || quantity === '1'"
            @click="quantity = String(Number(quantity) - 1)"
          >
            <AppIcon name="Minus" />
          </button>
          <input
            id="order-quantity"
            v-model="quantity"
            inputmode="numeric"
            autocomplete="off"
            :disabled="busy"
            :aria-invalid="!validQuantity || exceeds"
          /><span>주</span>
          <button
            class="icon-button"
            aria-label="수량 1주 늘리기"
            :disabled="busy || !validQuantity || quantity === '999999999999'"
            @click="quantity = String(Number(quantity) + 1)"
          >
            <AppIcon name="Plus" />
          </button>
        </div>
      </div>
      <p v-if="!validQuantity" class="error-text" role="alert">
        수량은 1주 이상, 12자리 이내의 숫자로 입력해 주세요.
      </p>
      <p v-else-if="exceeds" class="error-text" role="alert">
        주문 가능 수량을 초과했어요.
      </p>
      <p v-else-if="capacity" class="total">
        예상 금액
        <strong
          >{{
            number(String(BigInt(capacity.referencePrice) * BigInt(quantity)))
          }}원</strong
        >
      </p>
      <button
        class="button button-primary"
        :disabled="!canCreate"
        @click="create"
      >
        초안 만들기
      </button>
    </template>
    <template v-else>
      <h2 ref="heading" tabindex="-1">주문 초안</h2>
      <p class="total">
        {{ draft.side === 'BUY' ? '매수' : '매도' }} 예상 금액
        <strong>{{ number(draft.estimatedAmount) }}원</strong>
      </p>
      <dl class="detail-list">
        <div>
          <dt>종목 코드</dt>
          <dd>{{ draft.symbol }}</dd>
        </div>
        <div>
          <dt>
            {{ draft.orderType === 'LIMIT' ? '지정가' : '시장가 기준 가격' }}
          </dt>
          <dd>{{ number(draft.referencePrice) }}원</dd>
        </div>
        <div>
          <dt>주문 수량</dt>
          <dd>{{ number(draft.quantity) }}주</dd>
        </div>
        <div>
          <dt>생성 시각</dt>
          <dd>{{ time(draft.createdAt) }} KST</dd>
        </div>
        <div>
          <dt>만료 시각</dt>
          <dd>{{ time(draft.expiresAt) }} KST</dd>
        </div>
      </dl>
      <p class="fine-print">예상 금액에는 수수료와 세금이 포함되지 않아요.</p>
      <p v-if="expired" role="status">
        초안이 만료됐어요. 조건을 다시 확인해 주세요.
      </p>
      <p v-else-if="rechecked && !busy && !error" role="status">
        저장된 초안과 내용이 일치해요.
      </p>
      <button
        v-if="!expired"
        class="button button-primary"
        :disabled="busy"
        @click="check"
      >
        초안 다시 확인
      </button>
      <button class="button button-secondary" :disabled="busy" @click="edit">
        조건 수정하기
      </button>
    </template>
    <p v-if="busy && state === 'ready'" role="status">
      서버에서 확인하고 있어요.
    </p>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
.ticket {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
.ticket p,
.ticket h2,
.detail-list {
  margin: 0;
}
.choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.choices label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 52px;
  border-radius: 12px;
  border: 1px solid var(--control-line);
  cursor: pointer;
}
.choices input {
  width: 18px;
  height: 18px;
  accent-color: var(--focus);
  margin: 0;
}
.choices label:has(:checked) {
  background: var(--blue-soft);
  border-color: var(--focus);
  font-weight: 700;
}
.choices label:has(:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.limits {
  padding: 12px 16px;
  background: var(--soft);
  border-radius: 14px;
}
.total {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}
.total strong {
  font-size: 1.5rem;
  overflow-wrap: anywhere;
}
.quantity-control input {
  min-width: 0;
}
.detail-list dt {
  flex-shrink: 0;
}
</style>
