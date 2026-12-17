<script setup lang="ts">
import { nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import RecoveryCodes from '../features/auth/ui/RecoveryCodes.vue'
import { useAuthSession } from '../features/auth/model/session'
import { authMessage } from '../features/auth/model/messages'
import { announceAuth } from '../features/auth/model/announce'
const auth = useAuthSession(),
  busy = ref(false),
  error = ref(''),
  codes = ref<string[]>([]),
  title = ref<HTMLElement>()
onMounted(async () => {
  try {
    await auth.restore()
  } catch (cause) {
    error.value = authMessage(cause)
    announceAuth(error.value)
  }
})
onBeforeUnmount(() => {
  codes.value = []
})
async function regenerate() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    codes.value = await auth.regenerateCodes()
    await nextTick()
    title.value?.focus()
  } catch (cause) {
    error.value = authMessage(cause)
    announceAuth(error.value)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="page auth-page page-enter">
    <RouterLink to="/profile" class="back-link"
      ><AppIcon name="ArrowLeft" :size="20" />내 프로필</RouterLink
    >
    <div class="page-heading">
      <h1 ref="title" tabindex="-1">
        {{ codes.length ? '새 복구 코드를 저장해 주세요' : '로그인·복구 관리' }}
      </h1>
    </div>
    <p v-if="error" class="error-text auth-error" role="alert">{{ error }}</p>
    <RecoveryCodes v-if="codes.length" :codes="codes" @done="codes = []" />
    <template v-else-if="auth.state.status === 'authenticated'">
      <p class="fine-print">
        기기 인증 후 새 복구 코드를 발급해요.<br />기존 복구 코드와 다른 로그인
        연결은 종료돼요.
      </p>
      <button
        class="button button-primary full-width"
        :disabled="busy"
        :aria-busy="busy"
        @click="regenerate"
      >
        <AppIcon name="ShieldCheck" />{{
          busy ? '기기 인증을 기다리고 있어요' : '복구 코드 새로 발급'
        }}
      </button>
    </template>
    <p v-else-if="auth.state.status === 'loading'" role="status">
      로그인 정보를 확인하고 있어요.
    </p>
    <RouterLink v-else to="/login" class="button button-primary full-width"
      >로그인하고 계속하기</RouterLink
    >
  </div>
</template>
