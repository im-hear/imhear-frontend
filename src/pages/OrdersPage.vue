<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { findStock } from '../domain/market'
import { formatWon, previewOrder } from '../domain/finance'
import BaseDialog from '../components/BaseDialog.vue'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import AppIcon from '../components/AppIcon.vue'
const route = useRoute()
const stock = computed(() => findStock(String(route.params.symbol)))
const side = computed(() => (route.query.side === 'sell' ? '매도' : '매수'))
const quantity = ref('1')
const review = ref(false)
const submitted = ref(false)
function reviewOrder() {
  submitted.value = true
  review.value = estimate.value.ok
}
const estimate = computed(() =>
  previewOrder(stock.value?.price ?? '', quantity.value),
)
watch(
  () => route.fullPath,
  () => {
    review.value = false
    quantity.value = '1'
    submitted.value = false
  },
)
function adjust(amount: number) {
  const value = Number(quantity.value)
  quantity.value = String(
    Math.min(
      999999,
      Math.max(1, (Number.isFinite(value) ? Math.floor(value) : 1) + amount),
    ),
  )
}
</script>
<template>
  <div v-if="route.name === 'orders'" class="page">
    <div class="page-heading">
      <h1>주문·체결 내역</h1>
      <p>서버에서 확정한 결과를 이곳에서 확인해요.</p>
    </div>
    <section class="panel empty-state">
      <ThreeDIcon kind="wallet" :size="136" />
      <h2>아직 연결된 거래 내역이 없어요</h2>
      <p>지금은 화면 미리보기예요.<br />주문을 접수하거나 체결하지 않았어요.</p>
      <RouterLink to="/search" class="button button-primary"
        >종목 살펴보기</RouterLink
      >
    </section>
  </div>
  <div v-else-if="stock" class="page order-page">
    <RouterLink :to="`/stocks/${stock.symbol}`" class="back-link"
      ><AppIcon name="ArrowLeft" :size="20" />종목으로 돌아가기</RouterLink
    >
    <div class="page-heading">
      <h1>{{ stock.name }} 모의 {{ side }}</h1>
      <p>주문 내용을 확인하는 단계예요.<br />아직 주문이 실행되지 않아요.</p>
    </div>
    <section class="panel">
      <div class="section-heading">
        <h2>예시 현재가</h2>
        <span class="badge">실시간 아님</span>
      </div>
      <p class="order-price numeric">{{ formatWon(stock.price) }}</p>
      <p class="section-caption">12월 1일 10:30 KST 기준 예시</p>
      <label class="form-field"
        ><span>수량</span>
        <div class="quantity-control">
          <button
            type="button"
            class="icon-button"
            aria-label="수량 1주 줄이기"
            :disabled="Number(quantity) <= 1"
            @click="adjust(-1)"
          >
            <AppIcon name="Minus" /></button
          ><input
            v-model="quantity"
            inputmode="numeric"
            aria-describedby="quantity-error"
            aria-label="주문 수량"
            :aria-invalid="submitted && !estimate.ok"
          /><span>주</span
          ><button
            type="button"
            class="icon-button"
            aria-label="수량 1주 늘리기"
            @click="adjust(1)"
          >
            <AppIcon name="Plus" />
          </button></div
      ></label>
      <p
        v-if="submitted && !estimate.ok"
        id="quantity-error"
        class="error-text"
        role="alert"
      >
        {{ estimate.error }}
      </p>
      <dl class="detail-list">
        <div>
          <dt>예상 주문 금액</dt>
          <dd class="numeric">
            {{ estimate.ok ? formatWon(estimate.total) : '수량 확인 필요' }}
          </dd>
        </div>
        <div>
          <dt>거래 방식</dt>
          <dd>모의 {{ side }} 초안</dd>
        </div>
      </dl>
      <p class="fine-print">
        수수료·거래 정책은 서버 연결 후 확인해요. 표시 금액은 예시 가격 ×
        수량이에요.
      </p>
      <button
        type="button"
        class="button button-primary full-width"
        @click="reviewOrder"
      >
        주문 내용 확인
      </button>
    </section>
    <section class="status-notice">
      <AppIcon name="ShieldCheck" />
      <div>
        <h2>내 승인이 있어야 진행돼요</h2>
        <p>
          현재는 서버 미연결로 주문을 제출할 수 없어요. 실제 잔고나 체결 내역은
          변경되지 않아요.
        </p>
      </div>
    </section>
    <BaseDialog
      v-if="review"
      title="주문 내용을 확인해주세요"
      labelledby="order-review-title"
      @close="review = false"
      ><dl class="detail-list">
        <div>
          <dt>종목</dt>
          <dd>{{ stock.name }}</dd>
        </div>
        <div>
          <dt>구분</dt>
          <dd>모의 {{ side }}</dd>
        </div>
        <div>
          <dt>수량</dt>
          <dd>{{ quantity }}주</dd>
        </div>
        <div>
          <dt>예상 금액</dt>
          <dd>{{ estimate.ok ? formatWon(estimate.total) : '확인 필요' }}</dd>
        </div>
        <div>
          <dt>가격 기준</dt>
          <dd>12월 1일 10:30 KST · 예시</dd>
        </div>
      </dl>
      <p class="status-notice">
        예시 시세와 서버 미연결 상태에서는 승인할 수 없어요. 주문은 제출되지
        않았어요.
      </p>
      <button class="button button-primary full-width" disabled>
        서버 연결 후 승인 가능</button
      ><button class="text-button full-width" @click="review = false">
        내용 수정하기
      </button></BaseDialog
    >
  </div>
  <div v-else class="page empty-state">
    <h1>주문할 종목을 찾을 수 없어요</h1>
    <RouterLink to="/search" class="button button-primary"
      >종목 검색</RouterLink
    >
  </div>
</template>
