<script setup lang="ts">
import RefreshIcon from '@/components/ui/RefreshIcon.vue'
import GuideNote from '@/components/ui/GuideNote.vue'
import { findStock } from '@/features/stock/utils/stockCatalog'
import { speak, stopAudio } from '@/features/accessibility/stores/audio'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { formatDecimal as number } from '@/features/portfolio/utils/formatDecimal'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import { useOrderDraft } from '../composables/useOrderDraft'
import type { OrderDraft } from '../api/orders'
const props = defineProps<{
  accountId: string
  symbol: string
  livePrice?: string
  initialSide: 'BUY' | 'SELL'
  approving: boolean
  approvalError: string
  resumeDraftId?: string
  initialTerms?: {
    quantity?: string
    orderType?: 'MARKET' | 'LIMIT'
    limitPrice?: string
  }
}>()
const emit = defineEmits<{
  submit: [draft: OrderDraft]
  reset: []
  accessLost: []
}>()
const confirmed = ref(false)
function recheckDraft() {
  stopReview()
  confirmed.value = false
  void check()
}
function editConditions() {
  stopReview()
  emit('reset')
  edit()
}
function submit() {
  if (
    !confirmed.value ||
    busy.value ||
    props.approving ||
    !draft.value ||
    expired.value
  )
    return
  confirmed.value = false
  stopReview()
  emit('submit', draft.value)
}
const {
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
  recovering,
  edit,
  lookup,
  create,
  check,
  resume,
} = useOrderDraft(
  props.accountId,
  props.symbol,
  props.initialSide,
  () => emit('accessLost'),
  props.initialTerms,
)
onMounted(() => {
  if (props.resumeDraftId) void resume(props.resumeDraftId)
})
const currentPrice = computed(() =>
  props.livePrice && /^[1-9]\d{0,11}$/.test(props.livePrice)
    ? props.livePrice
    : undefined,
)
function applyCurrentPrice() {
  if (busy.value || orderType.value !== 'LIMIT' || !currentPrice.value) return
  price.value = currentPrice.value
}
// 입력 중 참고액은 한도 조회나 초안 생성 조건에 사용하지 않는다.
const estimate = computed(() => {
  if (!validQuantity.value || !validPrice.value || exceeds.value) return
  const limit = orderType.value === 'LIMIT'
  const unit =
    capacity.value?.referencePrice ?? (limit ? price.value : currentPrice.value)
  if (!unit) return
  return {
    basis: capacity.value
      ? '조회 기준가'
      : limit
        ? '입력한 지정가'
        : '실시간 체결가',
    unit: number(unit),
    total: number(String(BigInt(unit) * BigInt(quantity.value))),
  }
})
const heading = ref<HTMLElement>()
const rechecked = ref(false)
watch(
  draft,
  (next, old) => {
    confirmed.value = false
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
let isReading: (() => boolean) | undefined
function stopReview() {
  if (isReading?.()) stopAudio()
  isReading = undefined
}
onUnmounted(stopReview)
watch(expired, (value) => {
  if (value) stopReview()
})
function readOrder() {
  const order = draft.value
  if (!order) return
  const sideLabel = order.side === 'BUY' ? '매수' : '매도'
  const priceLabel = order.orderType === 'LIMIT' ? '지정가' : '시장가 기준 가격'
  const summary = [
    '키움 모의투자 주문 초안',
    [findStock(order.symbol)?.name, order.symbol.split('').join(' ')].join(' '),
    number(order.quantity) + '주 ' + sideLabel,
    priceLabel + ' ' + number(order.referencePrice) + '원',
    '예상 금액 ' +
      number(order.estimatedAmount) +
      '원. 수수료와 세금은 별도예요',
    order.orderType === 'MARKET' ? '시장가는 체결 가격이 달라질 수 있어요' : '',
    expired.value
      ? '만료된 초안이에요'
      : '한국 시간 ' +
        time(order.expiresAt) +
        ' 만료. 패스키로 인증하면 주문이 전송돼요',
  ]
    .filter(Boolean)
    .join('. ')
  isReading = speak(summary, {
    title: '주문 내용 듣기',
    message: '모의주문 조건을 읽고 있어요.',
  })
}
</script>
<template>
  <section
    class="panel ticket"
    :data-side="side"
    :aria-busy="busy || approving"
  >
    <template v-if="!draft">
      <h2 ref="heading" tabindex="-1">주문 조건</h2>
      <div role="radiogroup" aria-label="매매 구분" class="choices trade-side">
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
      <div v-if="orderType === 'LIMIT'" class="form-field">
        <div class="field-heading">
          <label for="limit-price">지정가 (원)</label>
          <button
            v-if="currentPrice"
            class="apply-price"
            type="button"
            :disabled="busy"
            @click="applyCurrentPrice"
          >
            현재가 적용
          </button>
        </div>
        <input
          id="limit-price"
          v-model="price"
          inputmode="numeric"
          autocomplete="off"
          placeholder="1주당 가격 입력"
          :disabled="busy"
          :aria-describedby="price && !validPrice ? 'price-error' : undefined"
          :aria-invalid="!!price && !validPrice"
        />
      </div>
      <GuideNote v-else-if="orderType === 'MARKET'" title="시장가 주문 안내">
        가격을 지정하지 않아요. 실제 체결 가격은 예상 금액을 계산할 때 쓴 가격과
        다를 수 있어요.
        <span v-if="side === 'BUY'"
          >매수 가능 수량은 당일 상한가를 기준으로 정해요.</span
        >
      </GuideNote>
      <p v-else class="fine-print">
        가격 유형을 선택해 주세요. 지정가를 선택하면 가격을 입력할 수 있어요.
      </p>
      <p
        v-if="!validPrice && price"
        id="price-error"
        class="error-text"
        role="alert"
      >
        지정가는 1원 이상, 12자리 이내의 숫자로 입력해 주세요.
      </p>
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
            :aria-describedby="
              !validQuantity || exceeds ? 'quantity-error' : undefined
            "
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
      <p
        v-if="!validQuantity"
        id="quantity-error"
        class="error-text"
        role="alert"
      >
        수량은 1주 이상, 12자리 이내의 숫자로 입력해 주세요.
      </p>
      <p
        v-else-if="exceeds"
        id="quantity-error"
        class="error-text"
        role="alert"
      >
        주문 가능 수량을 초과했어요.
      </p>
      <div v-else-if="estimate" class="preview">
        <p class="total">
          <span
            >{{ side === 'BUY' ? '매수' : '매도' }}
            {{ capacity ? '예상 금액' : '참고 예상액' }}</span
          >
          <strong>{{ estimate.total }}원</strong>
        </p>
        <p class="fine-print">
          {{ estimate.basis }} {{ estimate.unit }}원 × {{ number(quantity) }}주
          · 수수료와 세금 별도
        </p>
      </div>
      <button
        class="button button-secondary"
        :disabled="busy || !validPrice"
        @click="lookup"
      >
        <AppIcon name="Wallet" />주문 가능 금액·수량 조회
      </button>
      <div aria-live="polite">
        <div v-if="capacity" class="limits">
          <dl
            class="detail-list"
            tabindex="0"
            :data-narration="`${side === 'BUY' ? '매수 가능 금액' : '매도 가능 환산액'} ${number(capacity.availableAmount)}원, 가능 수량 ${number(capacity.availableQuantity)}주, 기준가 ${number(capacity.referencePrice)}원입니다.`"
          >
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
      <GuideNote icon="passkey" title="초안만 만들면 주문되지 않아요"
        >초안은 현금이나 주식을 묶어 두지 않아요. 다음 화면에서 조건을 확인하고
        패스키로 인증하면 모의주문이 전송돼요.</GuideNote
      >
      <button
        class="button button-primary"
        :disabled="!canCreate"
        @click="create"
      >
        {{ recovering ? '기존 초안 복구' : '초안 만들기'
        }}<AppIcon name="ArrowRight" />
      </button>
    </template>
    <template v-else>
      <h2 ref="heading" tabindex="-1">주문 초안</h2>
      <div class="estimate">
        <p class="total">
          {{ draft.side === 'BUY' ? '매수' : '매도' }} 예상 금액
          <strong>{{ number(draft.estimatedAmount) }}원</strong>
        </p>
        <p class="fees">
          <AppIcon name="CircleAlert" />수수료와 세금은 별도예요.
        </p>
      </div>
      <button
        class="button button-secondary"
        :disabled="busy || approving"
        @click="readOrder"
      >
        <AppIcon name="Volume2" :size="26" />주문 내용 듣기
      </button>
      <dl class="detail-list">
        <div>
          <dt>계좌</dt>
          <dd>키움 모의 · 연결 ID {{ accountId.slice(-6) }}</dd>
        </div>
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

      <p v-if="expired" role="status">
        초안이 만료됐어요. 조건을 다시 확인해 주세요.
      </p>
      <p
        v-else-if="rechecked && !busy && !error && !approving && !approvalError"
        role="status"
      >
        저장된 초안과 내용이 일치해요.
      </p>
      <template v-if="!expired">
        <div class="approval">
          <GuideNote
            id="send-warning"
            icon="passkey"
            title="패스키 인증 즉시 전송"
          >
            키움 모의투자에
            <strong
              >{{ findStock(draft.symbol)?.name || draft.symbol }}
              {{ number(draft.quantity) }}주
              {{ draft.side === 'BUY' ? '매수' : '매도' }}</strong
            >
            주문을 보내요.
            <span v-if="draft.orderType === 'MARKET'"
              >시장가는 실제 체결 가격이 표시된 기준가와 다를 수 있어요.</span
            >
          </GuideNote>
          <label
            ><input
              v-model="confirmed"
              aria-describedby="send-warning"
              type="checkbox"
              :disabled="busy || approving"
            />주문 조건을 확인했어요</label
          >
          <button
            class="button button-primary"
            :disabled="busy || approving || !confirmed"
            @click="submit"
          >
            <ThreeDIcon kind="passkey" :size="30" />패스키로 모의주문 제출
          </button>
        </div>
      </template>
      <p v-if="approving" role="status">
        인증과 주문 제출을 확인하고 있어요. 화면을 닫지 마세요.
      </p>
      <p v-else-if="approvalError" class="error-text" role="alert">
        {{ approvalError }}
      </p>
      <button
        v-if="!expired"
        class="refresh-action"
        :disabled="busy || approving"
        @click="recheckDraft"
      >
        <RefreshIcon :spinning="busy" />초안 다시 확인
      </button>
      <button
        class="button button-secondary"
        :disabled="busy || approving"
        @click="editConditions"
      >
        <AppIcon name="SlidersHorizontal" />조건 수정하기
      </button>
    </template>
    <p v-if="busy" class="loading-status" role="status">
      서버에서 확인하고 있어요.
    </p>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
.approval {
  display: grid;
  gap: 12px;
  border-top: 2px solid var(--line);
  padding-top: 20px;
  grid-template-columns: minmax(0, 1fr);
}
.approval label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 64px;
  padding: 12px;
  border: 2px solid var(--control-line);
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
}
.approval input {
  width: 30px;
  height: 30px;
  margin: 0;
  flex: none;
  accent-color: var(--focus);
}

.ticket {
  font-size: 1.125rem;
  word-break: keep-all;
  overflow-wrap: anywhere;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}
.ticket p,
.ticket h2,
.detail-list {
  margin: 0;
}
.choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 6em), 1fr));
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
  width: 24px;
  height: 24px;
  accent-color: var(--focus);
  margin: 0;
}
.approval label:has(:checked),
.choices label:has(:checked) {
  background: var(--blue-soft);
  border-color: var(--focus);
  font-weight: 700;
}
.approval label:has(:focus-visible),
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
.ticket[data-side='BUY'] {
  --trade-color: var(--up);
}
.ticket[data-side='SELL'] {
  --trade-color: var(--down);
}
.trade-side label {
  font-weight: 650;
  font-size: 1.25rem;
  min-height: 56px;
}
.trade-side label:has(:checked) {
  background: var(--trade-color);
  color: var(--surface);
  border-color: var(--trade-color);
}
.trade-side input:checked {
  accent-color: var(--surface);
}
.ticket .form-field {
  margin: 0;
  gap: 6px;
  font-size: 1.125rem;
}
.field-heading {
  display: flex;
  gap: 4px 12px;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
.apply-price {
  background: var(--blue-soft);
  color: var(--down);
  border: 1px solid var(--down);
  border-radius: 12px;
  min-height: 48px;
  padding: 6px 12px;
  font-weight: 650;
}
.ticket .form-field input {
  min-width: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-size: 1.375rem;
  font-weight: 650;
}
.ticket .form-field input::placeholder {
  color: var(--muted);
  font-size: 1.125rem;
  font-weight: 500;
}
.preview {
  padding: 12px 14px;
  background: var(--soft);
  border-radius: 14px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.preview strong,
.ticket .estimate strong {
  color: var(--trade-color);
}
.preview .fine-print {
  margin-top: 6px;
  font-weight: 500;
}

.estimate {
  padding: 16px;
  background: var(--soft);
  border-radius: 16px;
}
.estimate .total {
  display: grid;
  font-weight: 650;
}
.estimate strong {
  font-size: 1.875rem;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.ticket .fees {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--control-line);
  font-weight: 550;
}
.fees svg {
  flex: none;
  margin-top: 0.15em;
}
.ticket .button {
  min-height: 58px;
  padding-inline: 12px;
}
.ticket .button-primary {
  font-size: 1.25rem;
}
.ticket .icon-button {
  background: var(--soft);
  border: 1px solid var(--control-line);
}
.ticket .detail-list dt {
  font-size: 1.125rem;
}
@media (width < 420px) {
  .ticket {
    padding: 16px;
  }
}
</style>
