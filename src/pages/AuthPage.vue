<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ThreeDIcon from '../components/ThreeDIcon.vue'
import AppIcon from '../components/AppIcon.vue'
import SocialLoginButtons from '../components/SocialLoginButtons.vue'
import ProfileConsentPreview from '../components/ProfileConsentPreview.vue'
const route = useRoute()
const socialLoginEnabled = import.meta.env.VITE_SOCIAL_LOGIN_ENABLED === 'true'
const email = ref('')
const password = ref('')
const confirmation = ref('')
const message = ref('')
const showPassword = ref(false)
const submitted = ref(false)
const signup = computed(() => route.name === 'signup')
const recovery = computed(() => route.name === 'recover')
const title = computed(() =>
  signup.value ? '회원가입' : recovery.value ? '비밀번호 재설정' : '로그인',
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
  if (emailError.value || passwordError.value || confirmationError.value) {
    await nextTick()
    document
      .querySelector<HTMLInputElement>('input[aria-invalid="true"]')
      ?.focus()
    return
  }
  message.value = '인증 서버 연결 전이에요. 입력 내용은 전송되지 않았어요.'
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
            ? '이용할 계정을 만들어주세요.'
            : recovery
              ? '가입한 이메일을 입력해주세요.'
              : '편한 방법으로 로그인하고 이어가세요.'
        }}
      </p>
    </div>
    <aside v-if="signup" class="status-notice" aria-label="모의계좌 이용 안내">
      <AppIcon name="ShieldCheck" />
      <div>
        <strong>키움 모의계좌</strong>
        <p>가입만으로 공유 계좌의 조회·주문 권한이 생기지 않아요.</p>
        <p>개발 환경에서는 허용된 사용자만 공유 계좌를 이용해요.</p>
      </div>
    </aside>
    <template v-if="!recovery">
      <SocialLoginButtons @unavailable="message = $event" />
      <p class="social-login-caption">
        {{
          socialLoginEnabled
            ? '카카오·Google로 간편하게 시작할 수 있어요.'
            : '로그인 연결 전이에요.'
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
      @click="message = '패스키 연결 전이에요.'"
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
      >로그인 없이 둘러보기 <AppIcon name="ArrowRight" :size="18"
    /></RouterLink>
  </div>
</template>
