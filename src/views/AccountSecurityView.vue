<script setup lang="ts">
import { nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import GuideNote from '@/components/ui/GuideNote.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import RecoveryCodes from '@/features/auth/components/RecoveryCodes.vue'
import AuthNotice from '@/features/auth/components/AuthNotice.vue'
import PasswordField from '@/features/auth/components/PasswordField.vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { useAuthFeedback } from '@/features/auth/utils/feedback'
import { AppError } from '@/lib/http'
const { authFailure, authSuccess } = useAuthFeedback()
const auth = useAuthSession(),
  busy = ref(false),
  loading = ref(true),
  error = ref(''),
  missing = ref(false),
  password = ref(''),
  codes = ref<string[]>([]),
  title = ref<HTMLElement>()
let alive = true
async function load() {
  loading.value = true
  error.value = ''
  try {
    await auth.restore()
    await auth.loadSecurity()
  } catch (cause) {
    if (cause instanceof AppError && cause.status === 401) auth.clearLocal()
    if (alive) error.value = authFailure(cause)
  } finally {
    if (alive) loading.value = false
  }
}
onMounted(load)
onBeforeUnmount(() => {
  alive = false
  codes.value = []
  password.value = ''
})
async function enroll() {
  if (busy.value) return
  missing.value = !password.value
  if (missing.value) {
    error.value = authFailure(new AppError('PASSWORD_REAUTHENTICATION_FAILED'))
    await nextTick()
    document.getElementById('security-password')?.focus()
    return
  }
  busy.value = true
  error.value = ''
  try {
    await auth.addPasskey(password.value)
    if (alive)
      authSuccess(
        '간편인증을 등록했어요. PIN·패턴 등 기기에서 지원하는 방식으로 이용하세요.',
        '간편인증 등록',
      )
  } catch (cause) {
    if (alive) error.value = authFailure(cause)
  } finally {
    password.value = ''
    if (alive) busy.value = false
  }
}
async function regenerate() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await auth.regenerateCodes()
    if (!alive) return
    codes.value = result
    await nextTick()
    title.value?.focus()
  } catch (cause) {
    if (alive) error.value = authFailure(cause)
  } finally {
    if (alive) busy.value = false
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
        {{ codes.length ? '새 복구 코드를 저장해 주세요' : '로그인·보안' }}
      </h1>
      <p v-if="!codes.length">가입은 비밀번호로, 계좌·주문은 기기 인증으로.</p>
    </div>
    <AuthNotice
      v-if="error"
      id="security-error"
      kind="error"
      title="다시 확인해 주세요"
      :message="error"
    />
    <RecoveryCodes v-if="codes.length" :codes="codes" @done="codes = []" />
    <p v-else-if="loading" class="loading-status" role="status">
      로그인 정보를 확인하고 있어요.
    </p>
    <template v-else-if="auth.state.status === 'authenticated'">
      <section
        v-if="auth.state.security"
        class="auth-security-card"
        aria-labelledby="device-auth-title"
        tabindex="0"
        :data-narration="
          auth.state.security.passkeyRegistered
            ? '간편인증 등록 완료. 기기에서 지원하는 얼굴, 지문, PIN, 패턴으로 인증할 수 있어요.'
            : '간편인증 미등록. 계좌와 주문을 이용하기 전에 등록하세요.'
        "
      >
        <div class="section-heading">
          <h2 id="device-auth-title">
            <ThreeDIcon
              v-if="auth.state.security.passkeyRegistered"
              kind="passkey"
              :size="32"
            />
            간편인증
          </h2>
          <span class="badge">{{
            auth.state.security.passkeyRegistered ? '등록 완료' : '미등록'
          }}</span>
        </div>
        <p>기기에서 지원하는 얼굴·지문·PIN·패턴으로 인증해요.</p>
        <AuthNotice
          v-if="auth.state.security.passkeyRegistered"
          kind="success"
          message="이 계정에 간편인증이 등록됐어요."
        />
        <form v-else novalidate :aria-busy="busy" @submit.prevent="enroll">
          <p id="security-hint">
            <strong>계좌·주문을 이용하기 전에 등록하세요.</strong>
          </p>
          <PasswordField
            id="security-password"
            v-model="password"
            label="현재 비밀번호"
            :invalid="missing && !password"
            :described-by="
              missing && !password ? 'security-error' : 'security-hint'
            "
            :disabled="busy"
          />
          <button
            type="submit"
            class="button button-primary full-width"
            :disabled="busy"
          >
            <ThreeDIcon kind="passkey" :size="30" />
            {{ busy ? '기기 인증을 기다리고 있어요' : '간편인증 등록' }}
          </button>
        </form>
      </section>
      <button v-else class="button button-secondary full-width" @click="load">
        등록 상태 다시 확인
      </button>
      <section
        v-if="auth.state.security?.passkeyRegistered"
        class="auth-security-card"
      >
        <details>
          <summary>기기를 잃었을 때 대비하기 <span>(선택)</span></summary>
          <p>
            복구 코드는 기기 분실 때 간편인증을 다시 등록하는 예비 수단이에요.
            일반 로그인에는 필요 없어요.
          </p>
          <GuideNote
            id="regenerate-warning"
            icon="CircleAlert"
            title="발급 전 확인"
            >발급하면 이전 코드와 로그인 연결은 종료돼요.</GuideNote
          >
          <button
            class="button button-secondary full-width"
            :disabled="busy"
            aria-describedby="regenerate-warning"
            @click="regenerate"
          >
            <ThreeDIcon kind="passkey" :size="28" />복구 코드 새로 발급
          </button>
        </details>
      </section>
      <RouterLink to="/recover" class="setting-link"
        >비밀번호 변경<AppIcon name="ChevronRight" :size="20"
      /></RouterLink>
      <RouterLink
        v-if="auth.state.security?.passkeyRegistered"
        to="/recover/passkey"
        class="setting-link"
        >기기를 잃었나요?<AppIcon name="ChevronRight" :size="20"
      /></RouterLink>
    </template>
    <RouterLink v-else to="/login" class="button button-primary full-width"
      >로그인하고 계속하기</RouterLink
    >
  </div>
</template>
<style scoped>
#device-auth-title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.auth-security-card summary {
  cursor: pointer;
  min-height: 48px;
  padding: 12px 0;
  font-weight: 700;
  font-size: 1.125rem;
}
.auth-security-card details > * + * {
  margin-top: 16px;
}
</style>
