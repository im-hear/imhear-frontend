import {
  computed,
  nextTick,
  onMounted,
  onBeforeUnmount,
  ref,
  type Ref,
} from 'vue'
import { useRouter } from 'vue-router'
import { useAuthSession } from '@/features/auth/stores/session'
import { registerPasskey } from '@/features/auth/utils/webauthn'
import { useAuthFeedback } from '@/features/auth/utils/feedback'
import { AppError } from '@/lib/http'
import { useAuthAnnouncement } from '@/features/auth/utils/announce'
import type { Flow } from '@/features/auth/api/auth'
export function useEnrollment(
  recovery: Ref<boolean>,
  deviceRecovery: Ref<boolean>,
) {
  const { authFailure, authSuccess } = useAuthFeedback()
  const announceAuth = useAuthAnnouncement()
  const auth = useAuthSession(),
    router = useRouter()
  const phase = ref<
    | 'email'
    | 'sent'
    | 'consent'
    | 'existing'
    | 'missing'
    | 'reset'
    | 'recovery'
    | 'complete'
    | 'codes'
  >('email')
  const verificationId = ref('')
  const email = ref(''),
    nickname = ref(''),
    password = ref(''),
    recoveryCode = ref('')
  const terms = ref(false),
    privacy = ref(false),
    investment = ref(false)
  const busy = ref(false),
    errorCode = ref(''),
    error = ref(''),
    message = ref(''),
    submitted = ref(false),
    recoveryCodes = ref<string[]>([])
  const heading = ref<HTMLElement>(),
    emailField = ref<HTMLInputElement>(),
    codeField = ref<HTMLInputElement>()
  let alive = true,
    epoch = 0,
    sentAt = 0,
    retryAt = 0
  const now = ref(Date.now()),
    remaining = computed(() =>
      Math.max(0, Math.ceil((retryAt - now.value) / 1000)),
    )
  const timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
  const purpose = computed<Flow['purpose']>(() =>
    !recovery.value
      ? 'SIGNUP'
      : deviceRecovery.value
        ? 'RECOVER'
        : 'PASSWORD_RESET',
  )
  const emailError = computed(() =>
    email.value.trim().length > 254 ||
    !/^[\x21-\x7e]+$/.test(email.value.trim()) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())
      ? '이메일 주소를 확인해 주세요.'
      : '',
  )
  const passwordError = computed(() =>
    password.value.length < 8 ||
    password.value.length > 128 ||
    !password.value.trim()
      ? '비밀번호를 8~128자로 입력해 주세요.'
      : '',
  )
  const title = computed(() =>
    phase.value === 'missing'
      ? '가입한 계정이 없어요'
      : phase.value === 'existing'
        ? '이미 가입한 이메일이에요'
        : phase.value === 'codes'
          ? '복구 코드를 저장해 주세요'
          : phase.value === 'complete'
            ? deviceRecovery.value
              ? '간편인증을 복구했어요'
              : '가입이 완료됐어요'
            : phase.value === 'sent'
              ? '메일을 확인해 주세요'
              : phase.value === 'consent'
                ? '비밀번호를 정해 주세요'
                : phase.value === 'reset'
                  ? '새 비밀번호를 정해 주세요'
                  : phase.value === 'recovery'
                    ? '간편인증 복구'
                    : recovery.value
                      ? deviceRecovery.value
                        ? '간편인증 복구'
                        : '비밀번호 찾기'
                      : '회원가입',
  )
  async function focusHeading() {
    await nextTick()
    if (alive) heading.value?.focus({ preventScroll: true })
  }
  async function attempt(action: () => Promise<void>) {
    if (busy.value) return
    busy.value = true
    error.value = ''
    errorCode.value = ''
    message.value = ''
    try {
      await action()
    } catch (cause) {
      if (alive) {
        if (
          phase.value === 'consent' &&
          cause instanceof AppError &&
          cause.code === 'ACCOUNT_ALREADY_REGISTERED'
        ) {
          showAccountNotice('existing')
          await focusHeading()
          return
        }
        if (
          phase.value === 'reset' &&
          cause instanceof AppError &&
          cause.code === 'ACCOUNT_NOT_FOUND'
        ) {
          showAccountNotice('missing')
          await focusHeading()
          return
        }
        if (
          cause instanceof AppError &&
          cause.code === 'EMAIL_VERIFICATION_CONTEXT_MISMATCH'
        ) {
          changeEmail()
          error.value = authFailure(cause)
          await nextTick()
          emailField.value?.focus()
          return
        }
        errorCode.value = cause instanceof AppError ? cause.code : 'UNKNOWN'
        error.value = authFailure(cause)
      }
    } finally {
      if (alive) busy.value = false
    }
  }
  function showAccountNotice(next: 'existing' | 'missing') {
    phase.value = next
    password.value = ''
    submitted.value = false
    error.value = ''
    errorCode.value = ''
    message.value = ''
  }
  function applyFlow(flow: Flow, expectedEmail?: string) {
    if (
      flow.purpose !== purpose.value ||
      (expectedEmail &&
        flow.email.toLowerCase() !== expectedEmail.trim().toLowerCase())
    )
      return false
    verificationId.value = flow.verificationId
    email.value = flow.email
    if (flow.purpose === 'SIGNUP' && flow.alreadyRegistered) {
      showAccountNotice('existing')
      return true
    }
    submitted.value = false
    error.value = ''
    phase.value =
      flow.purpose === 'RECOVER'
        ? 'recovery'
        : flow.purpose === 'PASSWORD_RESET'
          ? 'reset'
          : 'consent'
    return true
  }
  async function checkConfirmation(passive = false) {
    if (phase.value !== 'sent' || busy.value) return
    const current = epoch,
      expected = email.value
    busy.value = true
    error.value = ''
    try {
      const flow = await auth.api.flow()
      if (!alive || epoch !== current) return
      if (applyFlow(flow, expected)) {
        message.value = ''
        await focusHeading()
        return
      }
      if (!passive) message.value = '입력한 이메일의 확인 링크를 열어 주세요.'
    } catch (cause) {
      if (!alive || epoch !== current) return
      if (cause instanceof AppError && cause.code === 'PASSKEY_FLOW_EXPIRED') {
        if (!passive)
          message.value =
            Date.now() - sentAt < 15 * 60 * 1000
              ? '아직 이메일 확인을 기다리고 있어요. 메일 안의 확인 버튼을 눌러 주세요.'
              : '확인을 이어갈 수 없어요. 메일을 다시 받아 주세요.'
      } else if (!passive) error.value = authFailure(cause)
    } finally {
      if (alive && epoch === current) busy.value = false
    }
    if (!passive && message.value) announceAuth(message.value)
  }
  async function resume() {
    await checkConfirmation()
  }
  async function sendEmail() {
    if (phase.value === 'sent' && remaining.value > 0) return
    submitted.value = true
    if (emailError.value) {
      await nextTick()
      emailField.value?.focus()
      announceAuth(emailError.value)
      return
    }
    await attempt(async () => {
      await auth.api.email(email.value.trim(), purpose.value)
      if (!alive) return
      phase.value = 'sent'
      sentAt = Date.now()
      retryAt = sentAt + 60000
      now.value = sentAt
      authSuccess('확인 메일을 보냈어요.', '메일 발송')
      await focusHeading()
    })
  }
  function changeEmail() {
    epoch++
    verificationId.value = ''
    nickname.value = ''
    terms.value = false
    privacy.value = false
    investment.value = false
    recoveryCode.value = ''
    phase.value = 'email'
    busy.value = false
    error.value = ''
    errorCode.value = ''
    message.value = ''
    submitted.value = false
    password.value = ''
  }
  async function enroll() {
    error.value = ''
    errorCode.value = ''
    submitted.value = true
    if (phase.value !== 'recovery' && passwordError.value) {
      await nextTick()
      document.getElementById('auth-new-password')?.focus()
      announceAuth(passwordError.value)
      return
    }
    if (phase.value === 'consent' && (!terms.value || !privacy.value)) {
      error.value = '필수 안내 두 항목에 동의해 주세요.'
      await nextTick()
      document
        .querySelector<HTMLInputElement>(
          '.auth-consent input[type="checkbox"]:not(:checked)[required]',
        )
        ?.focus()
      announceAuth(error.value)
      return
    }
    if (phase.value === 'recovery' && !recoveryCode.value.trim()) {
      error.value = '저장한 복구 코드를 입력해 주세요.'
      await nextTick()
      codeField.value?.focus()
      announceAuth(error.value)
      return
    }
    await attempt(async () => {
      if (phase.value === 'reset') {
        await auth.api.resetPassword(password.value, verificationId.value)
        if (!alive) return
        password.value = ''
        auth.clearLocal()
        authSuccess('새 비밀번호로 로그인해 주세요.', '비밀번호 변경')
        await router.replace('/login')
        return
      }
      if (phase.value === 'recovery') {
        const options = await auth.api.recoverOptions(recoveryCode.value)
        const credential = await registerPasskey(options)
        const result = await auth.api.enroll(options.ceremonyId, credential)
        if (!alive) return
        auth.accept(result.tokens)
        recoveryCodes.value = result.recoveryCodes
        recoveryCode.value = ''
      } else {
        const tokens = await auth.api.signupPassword({
          verificationId: verificationId.value,
          password: password.value,
          displayName: nickname.value.trim() || null,
          termsAccepted: terms.value,
          privacyAccepted: privacy.value,
          investmentProfileConsent: investment.value,
        })
        if (!alive) return
        auth.accept(tokens)
        password.value = ''
      }
      phase.value = 'complete'
      authSuccess(
        deviceRecovery.value
          ? '간편인증을 복구했어요.'
          : '회원가입을 마쳤어요.',
      )
      await focusHeading()
    })
  }
  function returned() {
    if (document.visibilityState === 'visible') void checkConfirmation(true)
  }
  onMounted(async () => {
    window.addEventListener('focus', returned)
    document.addEventListener('visibilitychange', returned)
    const current = epoch
    try {
      const flow = await auth.api.flow()
      if (alive && epoch === current && applyFlow(flow)) await focusHeading()
    } catch (cause) {
      if (
        alive &&
        !(cause instanceof AppError && cause.code === 'PASSKEY_FLOW_EXPIRED')
      )
        error.value = authFailure(cause)
    }
  })
  onBeforeUnmount(() => {
    alive = false
    epoch++
    clearInterval(timer)
    window.removeEventListener('focus', returned)
    document.removeEventListener('visibilitychange', returned)
    password.value = ''
    recoveryCode.value = ''
    recoveryCodes.value = []
  })
  return {
    auth,
    restartAvailable: computed(() =>
      ['PASSKEY_FLOW_EXPIRED', 'EMAIL_VERIFICATION_INVALID'].includes(
        errorCode.value,
      ),
    ),
    phase,
    email,
    nickname,
    password,
    passwordError,
    recoveryCode,
    terms,
    privacy,
    investment,
    busy,
    error,
    message,
    remaining,
    submitted,
    recoveryCodes,
    emailError,
    title,
    sendEmail,
    resume,
    enroll,
    changeEmail,
    setHeading: (node: unknown) => {
      heading.value = node instanceof HTMLElement ? node : undefined
    },
    setEmailField: (node: unknown) => {
      emailField.value = node instanceof HTMLInputElement ? node : undefined
    },
    setCodeField: (node: unknown) => {
      codeField.value = node instanceof HTMLInputElement ? node : undefined
    },
  }
}
