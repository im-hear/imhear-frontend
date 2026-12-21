<script setup lang="ts">
import { inject, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import AuthNotice from '@/features/auth/components/AuthNotice.vue'
import { emailProofKey } from '@/features/auth/utils/emailLink'
import { useAuthSession } from '@/features/auth/stores/session'
import { useAuthFeedback } from '@/features/auth/utils/feedback'
import { AppError } from '@/lib/http'
const { authFailure } = useAuthFeedback()
import type { Flow } from '@/features/auth/api/auth'
const proof = inject(emailProofKey, {}),
  auth = useAuthSession(),
  router = useRouter()
const busy = ref(false),
  error = ref(''),
  ready = ref(!!proof.token),
  verified = ref<Flow>()
const destination = (flow: Flow) =>
  flow.purpose === 'RECOVER'
    ? '/recover/passkey'
    : flow.purpose === 'PASSWORD_RESET'
      ? '/recover'
      : '/signup'
onMounted(async () => {
  if (proof.token) return
  busy.value = true
  try {
    verified.value = await auth.api.flow()
    ready.value = true
  } catch (cause) {
    if (!(cause instanceof AppError && cause.code === 'PASSKEY_FLOW_EXPIRED'))
      error.value = authFailure(
        cause instanceof AppError && cause.code === 'PASSKEY_FLOW_EXPIRED'
          ? new AppError('EMAIL_VERIFICATION_INVALID', 400)
          : cause,
      )
  } finally {
    busy.value = false
  }
})
async function confirm() {
  if (busy.value || !ready.value) return
  busy.value = true
  error.value = ''
  try {
    const flow = proof.token
      ? await auth.api.confirm(proof.token)
      : (verified.value ?? (await auth.api.flow()))
    proof.token = undefined
    await router.replace(destination(flow))
  } catch (cause) {
    if (
      cause instanceof AppError &&
      ['PASSKEY_FLOW_EXPIRED', 'EMAIL_VERIFICATION_INVALID'].includes(
        cause.code,
      )
    ) {
      proof.token = undefined
      ready.value = false
      verified.value = undefined
    }
    error.value = authFailure(
      cause instanceof AppError && cause.code === 'PASSKEY_FLOW_EXPIRED'
        ? new AppError('EMAIL_VERIFICATION_INVALID', 400)
        : cause,
    )
    if (!ready.value) {
      await nextTick()
      document.getElementById('confirmation-resend')?.focus()
    }
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="page auth-page page-enter">
    <div class="auth-success-icon" aria-hidden="true">
      <AppIcon name="Mail" :size="32" />
    </div>
    <div class="page-heading">
      <h1>이메일 확인</h1>
      <p>
        {{
          ready
            ? '확인하고 아임히어에서 계속해요.'
            : busy
              ? '확인 상태를 살펴보고 있어요.'
              : '메일 안의 확인 링크를 열어 주세요.'
        }}
      </p>
    </div>
    <AuthNotice
      v-if="error"
      kind="error"
      title="확인을 이어가지 못했어요"
      :message="error"
    />
    <button
      v-if="ready"
      class="button button-primary full-width"
      :disabled="busy"
      :aria-busy="busy"
      @click="confirm"
    >
      <AppIcon name="Check" />{{
        busy ? '확인하고 있어요' : verified ? '이어서 계속하기' : '이메일 확인'
      }}
    </button>
    <RouterLink
      id="confirmation-resend"
      to="/signup"
      class="button button-secondary full-width"
      ><AppIcon name="Mail" />가입 메일 다시 받기</RouterLink
    >
    <RouterLink to="/recover" class="button button-secondary full-width"
      ><AppIcon name="CircleHelp" />비밀번호 찾기</RouterLink
    >
  </div>
</template>
<style scoped>
.button + .button {
  margin-top: 12px;
}
</style>
