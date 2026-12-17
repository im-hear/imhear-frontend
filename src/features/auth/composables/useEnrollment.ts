import {
  computed,
  nextTick,
  onMounted,
  onBeforeUnmount,
  ref,
  type Ref,
} from 'vue'
import { useAuthSession } from '../model/session'
import { registerPasskey } from '../model/webauthn'
import { authMessage } from '../model/messages'
import { AppError } from '../../../shared/api/http'
import { announceAuth as announce } from '../model/announce'
export function useEnrollment(recovery: Ref<boolean>) {
  const auth = useAuthSession()
  const phase = ref<'email' | 'sent' | 'consent' | 'recovery' | 'codes'>(
    'email',
  )
  const email = ref(''),
    nickname = ref(''),
    recoveryCode = ref('')
  const terms = ref(false),
    privacy = ref(false),
    investment = ref(false)
  const busy = ref(false),
    error = ref(''),
    submitted = ref(false),
    recoveryCodes = ref<string[]>([])
  const heading = ref<HTMLElement>(),
    emailField = ref<HTMLInputElement>(),
    codeField = ref<HTMLInputElement>()
  const emailError = computed(() => {
    const value = email.value.trim()
    return value.length > 254 ||
      !/^[\x21-\x7e]+$/.test(value) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      ? '이메일 주소를 확인해 주세요.'
      : ''
  })
  const title = computed(() =>
    phase.value === 'codes'
      ? '복구 코드를 저장해 주세요'
      : phase.value === 'sent'
        ? '메일을 확인해 주세요'
        : phase.value === 'consent'
          ? '이제 패스키를 등록할게요'
          : phase.value === 'recovery'
            ? '새 패스키로 다시 시작해요'
            : recovery.value
              ? '계정 복구'
              : '회원가입',
  )
  async function focusHeading() {
    await nextTick()
    heading.value?.focus({ preventScroll: true })
  }
  async function attempt(action: () => Promise<void>) {
    if (busy.value) return
    busy.value = true
    error.value = ''
    try {
      await action()
    } catch (cause) {
      error.value = authMessage(cause)
      announce(error.value)
    } finally {
      busy.value = false
    }
  }
  async function resume() {
    await attempt(async () => {
      const flow = await auth.api.flow()
      email.value = flow.email
      phase.value = flow.purpose === 'RECOVER' ? 'recovery' : 'consent'
      await focusHeading()
    })
  }
  async function sendEmail() {
    submitted.value = true
    if (emailError.value) {
      await nextTick()
      emailField.value?.focus()
      announce(emailError.value)
      return
    }
    await attempt(async () => {
      await auth.api.email(
        email.value.trim(),
        recovery.value ? 'RECOVER' : 'SIGNUP',
      )
      phase.value = 'sent'
      announce('확인 메일을 보냈어요. 메일의 이메일 확인 버튼을 눌러 주세요.')
      await focusHeading()
    })
  }
  async function enroll() {
    submitted.value = true
    if (phase.value === 'consent' && (!terms.value || !privacy.value)) {
      error.value = '필수 약관 두 항목을 확인하고 동의해 주세요.'
      await nextTick()
      document
        .querySelector<HTMLInputElement>(
          '.auth-consent input:not(:checked)[required]',
        )
        ?.focus()
      return
    }
    if (phase.value === 'recovery' && !recoveryCode.value.trim()) {
      error.value = '저장한 복구 코드를 입력해 주세요.'
      await nextTick()
      codeField.value?.focus()
      announce(error.value)
      return
    }
    await attempt(async () => {
      const options =
        phase.value === 'recovery'
          ? await auth.api.recoverOptions(recoveryCode.value)
          : await auth.api.signupOptions({
              displayName: nickname.value.trim() || null,
              termsAccepted: terms.value,
              privacyAccepted: privacy.value,
              investmentProfileConsent: investment.value,
            })
      const credential = await registerPasskey(options)
      const result = await auth.api.enroll(options.ceremonyId, credential)
      auth.accept(result.tokens)
      recoveryCode.value = ''
      recoveryCodes.value = result.recoveryCodes
      phase.value = 'codes'
      announce(
        '패스키 등록을 완료했어요. 복구 코드를 안전한 곳에 저장해 주세요.',
      )
      await focusHeading()
    })
  }
  onMounted(async () => {
    try {
      const flow = await auth.api.flow()
      email.value = flow.email
      phase.value = flow.purpose === 'RECOVER' ? 'recovery' : 'consent'
      await focusHeading()
    } catch (cause) {
      if (!(cause instanceof AppError && cause.code === 'PASSKEY_FLOW_EXPIRED'))
        error.value = authMessage(cause)
    }
  })
  onBeforeUnmount(() => {
    recoveryCode.value = ''
    recoveryCodes.value = []
  })
  return {
    auth,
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
    setHeading: (node: unknown) => {
      heading.value = node instanceof HTMLElement ? node : undefined
    },
    setEmailField: (node: unknown) => {
      emailField.value = node instanceof HTMLInputElement ? node : undefined
    },
    setCodeField: (node: unknown) => {
      codeField.value = node instanceof HTMLInputElement ? node : undefined
    },
    emailError,
    title,
    sendEmail,
    resume,
    enroll,
  }
}
