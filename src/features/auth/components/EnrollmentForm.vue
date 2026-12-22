<script setup lang="ts">
import { toRef } from 'vue'
import GuideNote from '@/components/ui/GuideNote.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import RecoveryCodes from '@/features/auth/components/RecoveryCodes.vue'
import AuthNotice from '@/features/auth/components/AuthNotice.vue'
import PasswordField from '@/features/auth/components/PasswordField.vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useEnrollment } from '@/features/auth/composables/useEnrollment'
const props = defineProps<{ recovery: boolean; deviceRecovery: boolean }>()
const router = useRouter()
const {
  phase,
  email,
  nickname,
  password,
  passwordError,
  message,
  remaining,
  restartAvailable,
  changeEmail,
  recoveryCode,
  terms,
  privacy,
  investment,
  busy,
  error,
  submitted,
  recoveryCodes,
  setHeading,
  setEmailField,
  setCodeField,
  emailError,
  title,
  sendEmail,
  resume,
  enroll,
} = useEnrollment(toRef(props, 'recovery'), toRef(props, 'deviceRecovery'))
</script>
<template>
  <div class="auth-portal">
    <div class="page-heading">
      <h1 :ref="setHeading" tabindex="-1">{{ title }}</h1>
      <p v-if="phase === 'email'">
        {{
          recovery
            ? deviceRecovery
              ? '기기를 잃었을 때 복구 코드를 사용해요.'
              : '메일을 확인하고 새 비밀번호를 정해요.'
            : '이메일 확인 후 비밀번호만 정하면 돼요.'
        }}
      </p>
      <p v-else-if="phase === 'consent'">
        간편인증은 가입을 마친 뒤 선택할 수 있어요.
      </p>
      <p v-else-if="phase === 'recovery'">
        저장한 복구 코드 하나를 붙여넣어 주세요.
      </p>
    </div>
    <AuthNotice
      v-if="error"
      id="enrollment-error"
      kind="error"
      title="다시 확인해 주세요"
      :message="error"
    />
    <button
      v-if="restartAvailable"
      class="button button-secondary full-width"
      :disabled="busy"
      @click="changeEmail"
    >
      이메일 다시 확인하기
    </button>
    <form
      v-if="phase === 'email'"
      novalidate
      :aria-busy="busy"
      @submit.prevent="sendEmail"
    >
      <label class="form-field" for="auth-email"
        ><span>이메일</span>
        <input
          id="auth-email"
          :ref="setEmailField"
          v-model="email"
          :disabled="busy"
          type="email"
          autocomplete="email"
          inputmode="email"
          maxlength="254"
          required
          placeholder="name@example.com"
          :aria-invalid="submitted && !!emailError"
          :aria-describedby="
            submitted && emailError ? 'auth-email-error' : undefined
          "
        />
      </label>
      <p
        v-if="submitted && emailError"
        id="auth-email-error"
        class="error-text"
      >
        {{ emailError }}
      </p>
      <button
        class="button button-primary full-width"
        :disabled="busy"
        type="submit"
      >
        {{ busy ? '메일을 보내고 있어요' : '이메일 확인하기'
        }}<AppIcon name="ArrowRight" :size="20" />
      </button>
    </form>
    <section
      v-else-if="phase === 'sent'"
      class="auth-email-sent"
      aria-label="이메일 발송 안내"
    >
      <div class="auth-success-icon" aria-hidden="true">
        <AppIcon name="Check" :size="32" />
      </div>
      <p data-read-exclude class="auth-email-address">
        <AppIcon name="Mail" :size="20" />{{ email }}
      </p>
      <p>
        메일의 <strong>이메일 확인하기</strong>를 누르고 열린 화면에서 계속해요.
      </p>
      <AuthNotice v-if="message" :message="message" />
      <button
        class="button button-primary full-width"
        :disabled="busy"
        @click="resume"
      >
        확인 후 계속
      </button>
      <button
        class="text-button full-width"
        :disabled="busy || remaining > 0"
        @click="sendEmail"
      >
        {{
          remaining > 0 ? `다시 보내기 (${remaining}초 후)` : '메일 다시 보내기'
        }}
      </button>
      <button
        class="text-button full-width"
        :disabled="busy"
        @click="changeEmail"
      >
        이메일 주소 바꾸기
      </button>
    </section>
    <section
      v-else-if="phase === 'existing' || phase === 'missing'"
      class="auth-email-sent"
      aria-label="계정 확인 안내"
    >
      <p class="auth-email-address">
        <AppIcon name="Mail" :size="20" />{{ email }}
      </p>
      <p>
        {{
          phase === 'existing'
            ? '사용하던 계정으로 로그인해 주세요.'
            : '이메일 주소를 확인하거나 새로 가입해 주세요.'
        }}
      </p>
      <RouterLink
        :to="phase === 'existing' ? '/login' : '/signup'"
        class="button button-primary full-width"
        >{{ phase === 'existing' ? '로그인하기' : '회원가입하기' }}</RouterLink
      >
      <RouterLink
        v-if="phase === 'existing'"
        to="/recover"
        class="button button-secondary full-width"
        >비밀번호 찾기</RouterLink
      >
      <button class="text-button full-width" @click="changeEmail">
        {{ phase === 'existing' ? '다른 이메일로 가입' : '다른 이메일로 찾기' }}
      </button>
    </section>
    <form
      v-else-if="phase === 'consent'"
      class="auth-consent"
      novalidate
      :aria-busy="busy"
      @submit.prevent="enroll"
    >
      <p class="auth-email-address">확인한 이메일: {{ email }}</p>
      <button
        class="text-button full-width"
        type="button"
        :disabled="busy"
        @click="changeEmail"
      >
        이메일 주소 바꾸기
      </button>
      <PasswordField
        id="auth-new-password"
        v-model="password"
        label="비밀번호"
        autocomplete="new-password"
        :invalid="submitted && !!passwordError"
        :described-by="
          submitted && passwordError
            ? 'auth-password-error'
            : 'auth-password-hint'
        "
        :disabled="busy"
      />
      <p
        v-if="submitted && passwordError"
        id="auth-password-error"
        class="error-text"
      >
        {{ passwordError }}
      </p>
      <p v-else id="auth-password-hint" class="password-rule">
        <AppIcon name="CircleHelp" />8자 이상 · 붙여넣기 가능
      </p>
      <details class="auth-policy">
        <summary>이용약관·개인정보 안내 보기</summary>
        <div class="auth-policy-copy">
          <h2>개발 서비스 이용 안내</h2>
          <p>
            주가·뉴스·공시를 조회하고 키움 모의투자 계좌를 이용하는 개발
            서비스입니다. 계좌 조회와 주문 권한은 서버에서 별도로 확인합니다.
          </p>
          <h2>개인정보 처리 안내</h2>
          <p>
            가입·로그인·복구를 위해 이메일, 선택한 별명, 동의 기록, 패스키
            공개키·식별자, 비밀번호·선택 복구 코드의 해시를 관리합니다.
            얼굴·지문 정보, 기기 PIN과 개인키는 수집하지 않습니다.
          </p>
          <p>
            현재 개발용 안내입니다. 운영 서비스의 약관과 개인정보 보관·삭제
            정책은 별도로 확정합니다.
          </p>
        </div>
      </details>
      <label class="auth-check"
        ><input
          v-model="terms"
          :disabled="busy"
          type="checkbox"
          required
          :aria-invalid="submitted && !terms"
          :aria-describedby="
            submitted && error && !terms ? 'enrollment-error' : undefined
          "
        /><span>서비스 이용 안내에 동의해요 <small>(필수)</small></span></label
      >
      <label class="auth-check"
        ><input
          v-model="privacy"
          :disabled="busy"
          type="checkbox"
          required
          :aria-invalid="submitted && !privacy"
          :aria-describedby="
            submitted && error && !privacy ? 'enrollment-error' : undefined
          "
        /><span
          >개인정보 처리 안내에 동의해요 <small>(필수)</small></span
        ></label
      >
      <label class="auth-check"
        ><input v-model="investment" :disabled="busy" type="checkbox" /><span
          >투자성향 정보 제공에 동의해요 <small>(선택)</small></span
        ></label
      >
      <details class="auth-policy">
        <summary>별명 설정 <span>(선택)</span></summary>
        <label for="auth-nickname" class="form-field"
          ><span>별명</span
          ><input
            id="auth-nickname"
            v-model="nickname"
            :disabled="busy"
            autocomplete="nickname"
            maxlength="30"
            placeholder="아임히어 회원"
        /></label>
      </details>
      <button
        class="button button-primary full-width"
        :disabled="busy"
        type="submit"
      >
        <AppIcon name="ShieldCheck" />{{
          busy ? '가입하고 있어요' : '가입 완료'
        }}
      </button>
    </form>
    <form
      v-else-if="phase === 'reset'"
      novalidate
      :aria-busy="busy"
      @submit.prevent="enroll"
    >
      <p class="auth-email-address">확인한 이메일: {{ email }}</p>
      <button
        class="text-button full-width"
        type="button"
        :disabled="busy"
        @click="changeEmail"
      >
        이메일 주소 바꾸기
      </button>
      <PasswordField
        id="auth-new-password"
        v-model="password"
        label="새 비밀번호"
        autocomplete="new-password"
        :invalid="submitted && !!passwordError"
        :described-by="
          submitted && passwordError
            ? 'auth-password-error'
            : 'auth-password-hint'
        "
        :disabled="busy"
      />
      <p
        v-if="submitted && passwordError"
        id="auth-password-error"
        class="error-text"
      >
        {{ passwordError }}
      </p>
      <GuideNote
        v-else
        id="auth-password-hint"
        icon="ShieldCheck"
        title="비밀번호 변경 안내"
        >8자 이상 · 기존 로그인은 종료돼요.</GuideNote
      >
      <button
        class="button button-primary full-width"
        :disabled="busy"
        type="submit"
      >
        {{ busy ? '변경하고 있어요' : '비밀번호 변경' }}
      </button>
    </form>
    <section
      v-else-if="phase === 'complete'"
      class="auth-complete"
      aria-label="가입 또는 복구 완료"
    >
      <div class="auth-success-icon" aria-hidden="true">
        <AppIcon name="Check" :size="32" />
      </div>
      <p>이제 아임히어를 이용할 수 있어요.</p>
      <RouterLink to="/home" class="button button-primary full-width"
        >시작하기<AppIcon name="ArrowRight" :size="20"
      /></RouterLink>
      <RouterLink to="/security" class="button button-secondary full-width"
        ><ThreeDIcon kind="passkey" :size="28" />간편인증 설정
        <span>(선택)</span></RouterLink
      >
      <button
        v-if="recoveryCodes.length"
        class="text-button full-width"
        @click="phase = 'codes'"
      >
        복구 코드 저장 (선택)
      </button>
    </section>
    <form
      v-else-if="phase === 'recovery'"
      novalidate
      :aria-busy="busy"
      @submit.prevent="enroll"
    >
      <label for="recovery-code" class="form-field"
        ><span>복구 코드</span
        ><input
          id="recovery-code"
          :ref="setCodeField"
          v-model="recoveryCode"
          :disabled="busy"
          type="password"
          autocomplete="off"
          maxlength="80"
          required
          data-read-exclude
          :aria-invalid="submitted && !recoveryCode.trim()"
          :aria-describedby="
            submitted && error ? 'enrollment-error' : 'recovery-hint'
          "
      /></label>
      <GuideNote
        id="recovery-hint"
        title="새 패스키 등록 전 확인"
        icon="CircleAlert"
        >새 패스키를 등록하면 이전 패스키와 로그인 연결은 종료돼요.</GuideNote
      >
      <button
        class="button button-primary full-width"
        :disabled="busy"
        type="submit"
      >
        <ThreeDIcon kind="passkey" :size="30" />
        {{ busy ? '기기 인증을 기다리고 있어요' : '새 패스키 등록하기' }}
      </button>
      <details class="auth-policy">
        <summary>복구 코드가 없나요?</summary>
        <p>
          동기화된 패스키나 기존 기기에서 로그인을 시도해 주세요. 이메일만으로
          복구할 수는 없어요.
        </p>
      </details>
    </form>
    <RecoveryCodes
      v-else
      :codes="recoveryCodes"
      @done="router.replace('/home')"
    />
    <div
      v-if="
        phase !== 'codes' &&
        phase !== 'complete' &&
        phase !== 'existing' &&
        phase !== 'missing'
      "
      class="auth-links"
    >
      <RouterLink to="/login" class="button button-secondary">로그인</RouterLink
      ><RouterLink
        class="button button-secondary"
        :to="recovery ? '/signup' : '/recover'"
        >{{ recovery ? '회원가입' : '비밀번호 찾기' }}</RouterLink
      >
    </div>
  </div>
</template>

<style scoped>
.auth-check {
  gap: 12px;
  margin: 12px 0;
  padding: 14px;
  background: var(--surface);
  border: 1px solid var(--control-line);
  border-radius: 14px;
  overflow-wrap: anywhere;
}
.auth-check:has(:checked) {
  background: var(--blue-soft);
  border-color: var(--focus);
}
.auth-check:has([aria-invalid='true']) {
  border-color: var(--up);
}
.auth-check small {
  font-size: 1em;
  color: var(--ink);
  font-weight: 700;
  white-space: normal;
}
.auth-check input {
  width: max(24px, 1.25rem);
  height: max(24px, 1.25rem);
}
.auth-policy summary {
  min-height: 48px;
  padding: 12px 0;
  font-size: 1.125rem;
}
.password-rule {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 1.125rem;
  line-height: 1.6;
}
.password-rule svg {
  flex: none;
}
.auth-links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: 12px;
}
.auth-links .button {
  text-decoration: none;
  margin: 0;
}
</style>
