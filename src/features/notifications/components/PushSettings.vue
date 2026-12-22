<script setup lang="ts">
import RefreshIcon from '@/components/ui/RefreshIcon.vue'
import { useWebPush } from '@/features/notifications/composables/useWebPush'
import AppIcon from '@/components/ui/AppIcon.vue'

const { state, busy, enable, disable, check } = useWebPush()
const descriptions = {
  loading: '푸시 알림 상태를 확인하고 있어요.',
  unsupported:
    '이 환경에서는 푸시 알림을 사용할 수 없어요. HTTPS 주소에서 알림을 지원하는 브라우저로 열어 주세요.',
  'ios-install':
    'iPhone과 iPad에서는 Safari의 공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요. 홈 화면의 앱을 열고 로그인한 뒤 푸시 알림을 켜세요.',
  unconfigured:
    '서버의 푸시 알림 설정이 아직 준비되지 않았어요. 앱 안에서 알림 내역을 확인할 수 있어요.',
  denied:
    '알림 권한이 차단됐어요. 브라우저나 기기 설정에서 이 사이트의 알림을 허용한 뒤 다시 확인해 주세요.',
  on: '이 브라우저에서 푸시 알림을 받고 있어요.',
  off: '이 브라우저의 푸시 알림이 꺼져 있어요. 켜기를 누른 뒤 알림 권한을 허용하세요.',
  error:
    '푸시 알림 설정을 확인할 수 없어요. 네트워크 연결을 확인하고 다시 시도해 주세요.',
}
</script>
<template>
  <section class="panel" aria-labelledby="push-title">
    <h2 id="push-title">이 기기 푸시 알림</h2>
    <p
      role="status"
      tabindex="0"
      data-narration
      :class="{ 'loading-status': busy || state === 'loading' }"
    >
      {{ busy ? '푸시 알림을 설정하고 있어요.' : descriptions[state] }}
    </p>
    <button
      v-if="state === 'off'"
      class="button button-primary"
      :disabled="busy"
      @click="enable()"
    >
      <AppIcon name="Bell" />푸시 알림 켜기
    </button>
    <button
      v-else-if="state === 'on'"
      class="button button-secondary"
      :disabled="busy"
      @click="disable()"
    >
      푸시 알림 끄기
    </button>
    <button
      v-else-if="
        state === 'denied' || state === 'error' || state === 'unconfigured'
      "
      class="refresh-action"
      :disabled="busy"
      @click="check()"
    >
      <RefreshIcon :spinning="busy" />푸시 상태 다시 확인
    </button>
  </section>
</template>
<style scoped>
p {
  color: var(--muted);
  line-height: 1.6;
  margin-block: 0.75rem;
}
[role='status'] {
  color: var(--ink);
  font-weight: 600;
}
</style>
