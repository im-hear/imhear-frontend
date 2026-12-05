<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import { showToast } from '../composables/toast'
const tab = ref('알림 내역')
const priceAlerts = ref(true)
const tradeAlerts = ref(true)
const target = ref('')
const status = ref('')
function checkTarget() {
  if (!/^\d+$/.test(target.value) || BigInt(target.value) <= 0n) {
    status.value = '목표 가격을 양의 정수로 입력해주세요.'
    return
  }
  status.value = ''
  showToast('설정 내용을 확인했어요. 서버 미연결로 저장하지 않았어요.', {
    title: '알림 설정',
    icon: 'Bell',
  })
}
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading">
      <h1>알림</h1>
      <p>중요한 변화를 놓치지 않도록</p>
    </div>
    <div class="underline-tabs" role="group" aria-label="알림 메뉴">
      <button
        v-for="item in ['알림 내역', '알림 설정']"
        :key="item"
        :aria-pressed="tab === item"
        @click="tab = item"
      >
        {{ item }}
      </button>
    </div>
    <section v-if="tab === '알림 내역'" class="panel empty-state">
      <ThreeDIcon kind="bell" :size="132" />
      <h2>새로운 알림이 없어요</h2>
      <p>
        서버 연결 후 관심·보유 종목의 변화와<br />주문 결과를 확인할 수 있어요.
      </p>
      <button class="text-button" @click="tab = '알림 설정'">
        알림 설정 살펴보기 <AppIcon name="ChevronRight" />
      </button>
    </section>
    <template v-else
      ><section class="panel">
        <h2>알림 종류</h2>
        <div class="setting-row">
          <div>
            <strong id="price-alert-label">가격 변동 알림</strong>
            <p>관심·보유 종목의 중요한 가격 변화</p>
          </div>
          <button
            class="switch"
            role="switch"
            :aria-checked="priceAlerts"
            aria-labelledby="price-alert-label"
            @click="priceAlerts = !priceAlerts"
          >
            <span />
          </button>
        </div>
        <div class="setting-row">
          <div>
            <strong id="trade-alert-label">주문·체결 알림</strong>
            <p>서버에서 확정한 모의주문 결과</p>
          </div>
          <button
            class="switch"
            role="switch"
            :aria-checked="tradeAlerts"
            aria-labelledby="trade-alert-label"
            @click="tradeAlerts = !tradeAlerts"
          >
            <span />
          </button>
        </div>
        <p class="fine-print">
          지금은 설정 화면 예시예요. 변경 값이 서버에 저장되거나 실제 알림이
          발송되지는 않아요.
        </p>
      </section>
      <section class="panel">
        <h2>목표 가격 알림</h2>
        <p class="muted">삼성전자 · 005930</p>
        <form @submit.prevent="checkTarget">
          <label class="form-field"
            ><span>목표 가격 (원)</span
            ><input
              v-model="target"
              inputmode="numeric"
              placeholder="목표 가격 입력" /></label
          ><button class="button button-secondary full-width">
            설정 내용 확인
          </button>
        </form>
        <p v-if="status" role="status" class="setting-help">{{ status }}</p>
      </section></template
    >
  </div>
</template>
