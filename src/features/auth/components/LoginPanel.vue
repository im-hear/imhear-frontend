<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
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
  usingPasskey = ref(false),
  error = ref(''),
  missing = ref(false),
  emailField = ref<HTMLInputElement>()
let alive = true
onBeforeUnmount(() => {
  alive = false
  password.value = ''
})
async function login(device = false) {
  if (busy.value) return
  error.value = ''
  missing.value = false
  if (!device && (!email.value.trim() || !password.value)) {
    missing.value = true
    error.value = authFailure(new AppError('LOGIN_INPUT_REQUIRED'))
    await nextTick()
    ;(!email.value.trim()
      ? emailField.value
      : document.getElementById('login-password')
    )?.focus()
    return
  }
  usingPasskey.value = device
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
</script>
<template>
  <div class="auth-portal">
    <div class="page-heading login-heading">
      <div>
        <h1>로그인</h1>
        <p>다시 만나서 반가워요</p>
      </div>
      <ThreeDIcon kind="chart" :size="112" />
    </div>
    <AuthNotice
      v-if="error"
      id="login-error"
      kind="error"
      title="다시 확인해 주세요"
      :message="error"
    />
    <button
      class="button button-primary full-width"
      :disabled="busy"
      type="button"
      :aria-busy="busy && usingPasskey"
      aria-describedby="passkey-hint"
      @click="login(true)"
    >
      <span v-if="busy && usingPasskey" class="loading-status"
        >패스키 확인 중</span
      >
      <template v-else
        ><ThreeDIcon kind="passkey" :size="32" />패스키로 로그인</template
      >
    </button>
    <p id="passkey-hint" class="auth-device-hint">
      얼굴·지문 또는 기기 잠금으로 인증해요.
    </p>
    <form
      aria-labelledby="login-by-email"
      novalidate
      :aria-busy="busy && !usingPasskey"
      @submit.prevent="login()"
    >
      <h2 id="login-by-email">이메일로 로그인</h2>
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
          :aria-invalid="missing && !email.trim()"
          :aria-describedby="
            missing && !email.trim() ? 'login-error' : undefined
          "
      /></label>
      <PasswordField
        id="login-password"
        v-model="password"
        :disabled="busy"
        :invalid="missing && !password"
        :described-by="missing && !password ? 'login-error' : undefined"
      />
      <button
        class="button button-secondary full-width"
        :disabled="busy"
        type="submit"
      >
        {{ busy && !usingPasskey ? '로그인하고 있어요' : '로그인'
        }}<AppIcon name="ArrowRight" :size="20" />
      </button>
    </form>
    <div class="login-links">
      <RouterLink to="/recover">비밀번호 찾기</RouterLink>
      <RouterLink to="/signup">이메일로 회원가입</RouterLink>
    </div>
  </div>
</template>
<style scoped>
.auth-portal {
  container-type: inline-size;
  background:
    radial-gradient(ellipse 70% 200px at 95% 0%, var(--blue-soft), transparent),
    var(--surface);
  border: 1px solid var(--line);
  border-radius: 26px;
  padding: 14px clamp(14px, 4vw, 30px) 10px;
  box-shadow: 0 12px 40px rgb(24 54 100 / 6%);
  overflow-wrap: anywhere;
}
.auth-portal .login-heading {
  margin: 0 0 14px;
}
.login-heading p {
  margin: 4px 0 0;
  font-size: 1rem;
  color: var(--muted);
}
.auth-device-hint {
  margin: 12px auto 22px;
  color: var(--muted);
  font-size: 1rem;
  line-height: 1.5;
}
#login-by-email {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 16px;
  font-size: 1rem;
  color: var(--muted);
}
#login-by-email::before,
#login-by-email::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}
.auth-portal form > .button {
  margin-top: 18px;
}
.login-links {
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 12px 0 4px;
}
.login-links a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 4px clamp(10px, 4cqi, 20px);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--muted);
  text-align: center;
  word-break: keep-all;
  text-decoration: none;
}
.login-links a + a {
  position: relative;
  color: var(--focus);
}
.login-links a + a::before {
  content: '';
  position: absolute;
  left: 0;
  width: 1px;
  height: 0.9em;
  background: var(--control-line);
  opacity: 0.45;
}
.login-links a:hover,
.login-links a:focus-visible {
  text-decoration: underline;
  text-underline-offset: 4px;
}
@container (width < 16rem) {
  .login-links a {
    padding-inline: 4px;
  }
}
@container (width < 14rem) {
  .login-links {
    flex-direction: column;
  }
  .login-links a + a::before {
    display: none;
  }
}
</style>
