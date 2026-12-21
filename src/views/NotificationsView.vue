<script setup lang="ts">
import GuideNote from '@/components/ui/GuideNote.vue'
import { nextTick, ref } from 'vue'
import SettingChoice from '@/components/ui/SettingChoice.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import { useToastStore } from '@/stores/toast'
const { showToast } = useToastStore()
const tab = ref('알림 내역')
const priceAlerts = ref(true)
const tradeAlerts = ref(true)
const target = ref('')
const status = ref('')
const priceField = ref<HTMLInputElement>()
const alertHeading = ref<HTMLElement>()
async function openSettings() {
  tab.value = '알림 설정'
  await nextTick()
  alertHeading.value?.focus()
}
function checkTarget() {
  if (!/^\d+$/.test(target.value) || BigInt(target.value) <= 0n) {
    status.value = '목표 가격을 양의 정수로 입력해주세요.'
    priceField.value?.focus()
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
      <button class="button button-secondary" @click="openSettings">
        알림 설정 살펴보기 <AppIcon name="ChevronRight" />
      </button>
    </section>
    <template v-else>
      <section class="panel">
        <h2 ref="alertHeading" tabindex="-1" aria-describedby="preview">
          알림 종류
        </h2>
        <GuideNote icon="Bell" title="알림 설정 미리보기"
          ><span id="preview"
            >알림 연결 전이에요. 설정은 저장되지 않아요.</span
          ></GuideNote
        >
        <div class="setting-row">
          <div>
            <strong id="price-alert-label">가격 변동 알림</strong>
            <p id="price-alert-help">관심·보유 종목의 중요한 가격 변화</p>
          </div>
          <SettingChoice
            :value="priceAlerts"
            labelledby="price-alert-label"
            aria-describedby="price-alert-help"
            @change="priceAlerts = $event"
          />
        </div>
        <div class="setting-row">
          <div>
            <strong id="trade-alert-label">주문·체결 알림</strong>
            <p id="trade-alert-help">주문 접수와 체결 결과</p>
          </div>
          <SettingChoice
            :value="tradeAlerts"
            labelledby="trade-alert-label"
            aria-describedby="trade-alert-help"
            @change="tradeAlerts = $event"
          />
        </div>
      </section>
      <section class="panel">
        <h2>목표 가격 알림</h2>
        <p class="muted">삼성전자 · 005930</p>
        <form @submit.prevent="checkTarget">
          <label class="form-field"
            ><span>목표 가격 (원)</span
            ><input
              ref="priceField"
              v-model="target"
              :aria-invalid="Boolean(status)"
              :aria-describedby="status ? 'price-error' : undefined"
              inputmode="numeric"
              placeholder="목표 가격 입력"
              @input="status = ''"
          /></label>
          <p v-if="status" id="price-error" role="alert" class="price-error">
            {{ status }}
          </p>
          <button class="button button-secondary full-width">
            설정 내용 확인
          </button>
        </form>
      </section>
    </template>
  </div>
</template>
<style scoped>
.setting-row p {
  line-height: 1.6;
  color: var(--ink);
}
.price-error {
  margin-block: 1rem;
  font-weight: 700;
  color: var(--up);
}
</style>
