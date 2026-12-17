<script setup lang="ts">
import { inject, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import { emailProofKey } from '../features/auth/model/emailLink'
import { useAuthSession } from '../features/auth/model/session'
import { authMessage } from '../features/auth/model/messages'
import { announceAuth } from '../features/auth/model/announce'
const proof = inject(emailProofKey, {}),
  auth = useAuthSession(),
  router = useRouter()
const busy = ref(false),
  error = ref('')
async function confirm() {
  if (busy.value) return
  busy.value = true
  try {
    const flow = proof.token
      ? await auth.api.confirm(proof.token)
      : await auth.api.flow()
    proof.token = undefined
    await router.replace(flow.purpose === 'RECOVER' ? '/recover' : '/signup')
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
    <div class="page-heading">
      <h1>이메일 확인</h1>
      <p>아래 버튼을 누르면 가입 또는 복구를 이어갈 수 있어요.</p>
    </div>
    <p v-if="error" class="error-text auth-error" role="alert">{{ error }}</p>
    <button
      class="button button-primary full-width"
      :disabled="busy"
      :aria-busy="busy"
      @click="confirm"
    >
      <AppIcon name="Check" />{{ busy ? '확인하고 있어요' : '이메일 확인' }}
    </button>
    <RouterLink to="/signup" class="text-button full-width"
      >확인 메일 다시 요청하기</RouterLink
    >
  </div>
</template>
