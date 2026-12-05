<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import AppIcon from '../components/AppIcon.vue'
import SocialLoginButtons from '../components/SocialLoginButtons.vue'
import ProfileConsentPreview from '../components/ProfileConsentPreview.vue'
import InitialCapitalPicker from '../components/InitialCapitalPicker.vue'
const route = useRoute()
const socialLoginEnabled = import.meta.env.VITE_SOCIAL_LOGIN_ENABLED === 'true'
const email = ref('')
const password = ref('')
const confirmation = ref('')
const message = ref('')
const showPassword = ref(false)
const submitted = ref(false)
const initialCapital = ref<number | null>(null)
const signup = computed(() => route.name === 'signup')
const recovery = computed(() => route.name === 'recover')
const title = computed(() =>
  signup.value
    ? 'ImHear와 함께 시작해요'
    : recovery.value
      ? '비밀번호를 다시 설정해요'
      : '다시 만나 반가워요',
)
const emailError = computed(() =>
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())
    ? '올바른 이메일 주소를 입력해주세요.'
    : '',
)
const passwordError = computed(() =>
  !recovery.value && !password.value ? '비밀번호를 입력해주세요.' : '',
)
const confirmationError = computed(() =>
  signup.value && password.value !== confirmation.value
    ? '비밀번호가 일치하지 않아요.'
    : '',
)
async function submit() {
  submitted.value = true
  message.value = ''
  if (
    emailError.value ||
    passwordError.value ||
    confirmationError.value ||
    (signup.value && initialCapital.value === null)
  ) {
    await nextTick()
    document
      .querySelector<HTMLInputElement>('input[aria-invalid="true"]')
      ?.focus()
    return
  }
  message.value =
    '인증 서버 연결을 준비하고 있어요. 입력 내용은 전송하거나 저장하지 않았어요. 미리보기로 계속 둘러볼 수 있어요.'
  password.value = ''
  confirmation.value = ''
  submitted.value = false
}
watch(
  () => route.name,
  () => {
    email.value = ''
    password.value = ''
    confirmation.value = ''
    message.value = ''
    submitted.value = false
    showPassword.value = false
    initialCapital.value = null
  },
)
</script>
<template>
  <div class="page auth-page page-enter">
    <RouterLink to="/setup" class="back-link"
      ><AppIcon name="ArrowLeft" :size="20" />보기 설정</RouterLink
    ><ThreeDIcon v-if="signup || recovery" kind="shield" :size="116" />
    <div class="page-heading">
      <h1>{{ title }}</h1>
      <p>
        {{
          signup
            ? '편한 방법으로 가입하고, 나에게 맞는 투자를 연습해요.'
            : recovery
              ? '가입한 이메일을 입력해주세요.'
              : '편한 방법으로 로그인하고 이어가세요.'
        }}
      </p>
    </div>
    <InitialCapitalPicker
      v-if="signup"
      v-model="initialCapital"
      :invalid="submitted && initialCapital === null"
    />
    <template v-if="!recovery">
      <SocialLoginButtons @unavailable="message = $event" />
      <p class="social-login-caption">
        {{
          socialLoginEnabled
            ? '카카오·Google로 간편하게 시작할 수 있어요.'
            : '소셜 로그인 연결 준비 중 · 이메일 화면도 함께 제공해요.'
        }}
      </p>
      <p class="form-divider">
        또는 이메일로 {{ signup ? '가입하기' : '로그인' }}
      </p>
    </template>
    <p v-if="message" class="status-notice auth-status" role="status">
      {{ message }}
    </p>
    <button
      v-if="!signup && !recovery"
      class="button button-secondary full-width"
      @click="
        message =
          '패스키는 인증 서버와 서비스 도메인 연결 후 사용할 수 있어요. 이메일 로그인 화면도 함께 준비했어요.'
      "
    >
      <AppIcon name="ShieldCheck" />패스키로 로그인
    </button>
    <form id="auth-form" novalidate @submit.prevent="submit">
      <label class="form-field" for="email"
        ><span>이메일</span
        ><input
          id="email"
          v-model="email"
          type="email"
          autocomplete="email"
          inputmode="email"
          placeholder="name@example.com"
          required
          maxlength="254"
          :aria-invalid="submitted && !!emailError"
          aria-describedby="email-error"
      /></label>
      <p
        v-if="submitted && emailError"
        id="email-error"
        class="error-text"
        role="alert"
      >
        {{ emailError }}
      </p>
      <template v-if="!recovery"
        ><label class="form-field" for="password"
          ><span id="password-label">비밀번호</span
          ><span class="password-input"
            ><input
              id="password"
              v-model="password"
              aria-labelledby="password-label"
              :type="showPassword ? 'text' : 'password'"
              :autocomplete="signup ? 'new-password' : 'current-password'"
              placeholder="비밀번호를 입력해주세요"
              required
              :aria-invalid="submitted && !!passwordError"
              aria-describedby="password-error"
            /><button
              type="button"
              :aria-pressed="showPassword"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? '숨기기' : '보기' }}
            </button></span
          ></label
        >
        <p
          v-if="submitted && passwordError"
          id="password-error"
          class="error-text"
          role="alert"
        >
          {{ passwordError }}
        </p></template
      ><template v-if="signup"
        ><label class="form-field" for="confirmation"
          ><span>비밀번호 확인</span
          ><input
            id="confirmation"
            v-model="confirmation"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password"
            placeholder="비밀번호를 다시 입력해주세요"
            required
            :aria-invalid="submitted && !!confirmationError"
            aria-describedby="confirmation-error"
        /></label>
        <p
          v-if="submitted && confirmationError"
          id="confirmation-error"
          class="error-text"
          role="alert"
        >
          {{ confirmationError }}
        </p>
        <p class="fine-print">
          가입 후 이메일 확인과 패스키 등록을 안내할 예정이에요. 현재 화면에서는
          계정을 생성하지 않아요.
        </p>
        <ProfileConsentPreview /> </template
      ><button type="submit" class="button button-primary full-width">
        {{
          signup
            ? '이메일로 가입하기'
            : recovery
              ? '재설정 메일 요청'
              : '이메일로 로그인'
        }}
      </button>
    </form>
    <div class="auth-links">
      <RouterLink v-if="!signup" to="/signup">회원가입</RouterLink
      ><RouterLink v-else to="/login">로그인</RouterLink
      ><RouterLink v-if="!recovery" to="/recover"
        >비밀번호를 잊으셨나요?</RouterLink
      >
    </div>
    <RouterLink to="/home" class="text-button full-width"
      >로그인 없이 미리보기 <AppIcon name="ArrowRight" :size="18"
    /></RouterLink>
  </div>
</template>
