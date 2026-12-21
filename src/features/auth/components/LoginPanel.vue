<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import SocialLoginButtons from '@/features/auth/components/SocialLoginButtons.vue'
import AuthNotice from '@/features/auth/components/AuthNotice.vue'
import PasswordField from '@/features/auth/components/PasswordField.vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { useAuthFeedback } from '@/features/auth/utils/feedback'
import { AppError } from '@/lib/http'
const { authFailure, authSuccess } = useAuthFeedback()
const auth = useAuthSession(),
  router = useRouter(),
  email = ref(''),
  password = ref(''),
  busy = ref(false),
  error = ref(''),
  emailField = ref<HTMLInputElement>()
let alive = true
onBeforeUnmount(() => {
  alive = false
  password.value = ''
})
async function login(device = false) {
  if (busy.value) return
  error.value = ''
  if (!device && (!email.value.trim() || !password.value)) {
    error.value = authFailure(new AppError('LOGIN_INPUT_REQUIRED'))
    await nextTick()
    ;(!email.value.trim()
      ? emailField.value
      : document.getElementById('login-password')
    )?.focus()
    return
  }
  busy.value = true
  try {
    if (device) await auth.login()
    else await auth.passwordLogin(email.value.trim(), password.value)
    if (!alive) return
    password.value = ''
    authSuccess('로그인했어요.')
    await router.replace('/home')
  } catch (cause) {
    if (alive) error.value = authFailure(cause)
  } finally {
    if (alive) busy.value = false
  }
}
function unavailable(message: string) {
  error.value = message
}
</script>
<template>
  <div class="auth-portal">
    <div class="page-heading">
      <h1>로그인</h1>
      <p>이메일로 시작하고, 간편인증은 선택하세요.</p>
    </div>
    <AuthNotice
      v-if="error"
      kind="error"
      title="다시 확인해 주세요"
      :message="error"
    />
    <form novalidate :aria-busy="busy" @submit.prevent="login()">
      <label for="login-email" class="form-field"
        ><span>이메일</span
        ><input
          id="login-email"
          ref="emailField"
          v-model="email"
          type="email"
          autocomplete="username"
          inputmode="email"
          maxlength="254"
          required
          :disabled="busy"
          placeholder="name@example.com"
      /></label>
      <PasswordField id="login-password" v-model="password" :disabled="busy" />
      <div class="auth-forgot">
        <RouterLink to="/recover">비밀번호 찾기</RouterLink>
      </div>
      <button
        class="button button-primary full-width"
        :disabled="busy"
        type="submit"
      >
        {{ busy ? '로그인하고 있어요' : '로그인'
        }}<AppIcon name="ArrowRight" :size="20" />
      </button>
    </form>
    <button
      class="button button-secondary full-width"
      :disabled="busy"
      @click="login(true)"
    >
      <AppIcon name="ShieldCheck" />패스키로 로그인
    </button>
    <p class="fine-print auth-device-hint">
      등록한 기기의 얼굴·지문·PIN·패턴으로 인증해요.
    </p>
    <RouterLink to="/signup" class="text-button full-width"
      >이메일로 회원가입</RouterLink
    >
    <SocialLoginButtons @unavailable="unavailable" />
  </div>
</template>
