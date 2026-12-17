<script setup lang="ts">
import { toRef } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '../../../components/AppIcon.vue'
import { useEnrollment } from '../composables/useEnrollment'
const props = defineProps<{ recovery: boolean }>()
const router = useRouter()
const {
  phase,
  email,
  nickname,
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
  copyCodes,
  downloadCodes,
} = useEnrollment(toRef(props, 'recovery'))
</script>
<template>
  <div class="auth-portal">
    <div class="page-heading">
      <h1 :ref="setHeading" tabindex="-1">{{ title }}</h1>
      <p v-if="phase === 'email'">
        {{
          recovery
            ? '이메일을 확인한 뒤 저장한 복구 코드를 사용해요.'
            : '비밀번호 없이 이메일로 시작해요.'
        }}
      </p>
      <p v-else-if="phase === 'consent'">
        기기에서 얼굴·지문 또는 PIN으로 로그인할 수 있어요.
      </p>
      <p v-else-if="phase === 'recovery'">
        저장한 복구 코드 하나를 붙여넣어 주세요.
      </p>
    </div>
    <p v-if="error" class="error-text auth-error" role="alert">{{ error }}</p>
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
      <p data-read-exclude class="auth-email-address">{{ email }}</p>
      <p>메일의 <strong>이메일 확인하기</strong> 버튼을 눌러 주세요.</p>
      <button
        class="button button-primary full-width"
        :disabled="busy"
        @click="resume"
      >
        확인 후 계속
      </button>
      <button
        class="text-button full-width"
        :disabled="busy"
        @click="sendEmail"
      >
        메일 다시 보내기
      </button>
      <button class="text-button full-width" @click="phase = 'email'">
        이메일 주소 바꾸기
      </button>
    </section>
    <form
      v-else-if="phase === 'consent'"
      class="auth-consent"
      novalidate
      :aria-busy="busy"
      @submit.prevent="enroll"
    >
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
            공개키·식별자와 복구 코드 해시를 관리합니다. 얼굴·지문 정보, 기기
            PIN과 개인키는 수집하지 않습니다.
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
          type="checkbox"
          required
          :aria-invalid="submitted && !terms"
        /><span>서비스 이용 안내에 동의해요 <small>(필수)</small></span></label
      >
      <label class="auth-check"
        ><input
          v-model="privacy"
          type="checkbox"
          required
          :aria-invalid="submitted && !privacy"
        /><span
          >개인정보 처리 안내에 동의해요 <small>(필수)</small></span
        ></label
      >
      <label class="auth-check"
        ><input v-model="investment" type="checkbox" /><span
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
          busy ? '기기 인증을 기다리고 있어요' : '패스키 등록하고 가입하기'
        }}
      </button>
    </form>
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
          type="password"
          autocomplete="off"
          maxlength="80"
          required
          data-read-exclude
          :aria-invalid="submitted && !recoveryCode.trim()"
      /></label>
      <p class="fine-print">
        새 패스키를 등록하면 이전 패스키와 로그인 연결은 종료돼요.
      </p>
      <button
        class="button button-primary full-width"
        :disabled="busy"
        type="submit"
      >
        {{ busy ? '기기 인증을 기다리고 있어요' : '새 패스키 등록하기' }}
      </button>
      <p class="fine-print">
        복구 코드가 없다면 동기화된 패스키나 기존 기기에서 로그인을 시도해
        주세요. 이메일만으로 복구할 수는 없어요.
      </p>
    </form>
    <section v-else class="auth-recovery-codes" aria-label="복구 코드 보관">
      <p>
        기기를 잃었을 때 필요한 코드예요.<br />안전한 곳에 저장하고 다른
        사람에게 공유하지 마세요.
      </p>
      <label for="issued-recovery-codes" class="form-field"
        ><span>복구 코드 8개</span
        ><textarea
          id="issued-recovery-codes"
          readonly
          autocomplete="off"
          spellcheck="false"
          rows="8"
          :value="recoveryCodes.join('\n')"
          data-read-exclude
        />
      </label>
      <div class="auth-code-actions">
        <button class="button button-secondary" @click="copyCodes">
          복사하기</button
        ><button class="button button-secondary" @click="downloadCodes">
          파일로 저장
        </button>
      </div>
      <button
        class="button button-primary full-width"
        @click="router.replace('/home')"
      >
        완료
      </button>
    </section>
    <div v-if="phase !== 'codes'" class="auth-links">
      <RouterLink to="/login">패스키로 로그인</RouterLink
      ><RouterLink :to="recovery ? '/signup' : '/recover'">{{
        recovery ? '회원가입' : '계정 복구'
      }}</RouterLink>
    </div>
  </div>
</template>
