<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '../../../components/AppIcon.vue'
import SocialLoginButtons from '../../../components/SocialLoginButtons.vue'
import { useAuthSession } from '../model/session'
import { authMessage } from '../model/messages'
import { preferences } from '../../../composables/preferences'
import { speak } from '../../../composables/audio'
const auth = useAuthSession(),
  router = useRouter()
const busy = ref(false),
  error = ref('')
const socialEnabled = import.meta.env.VITE_SOCIAL_LOGIN_ENABLED === 'true'
async function login() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await auth.login()
    await router.replace('/home')
  } catch (cause) {
    error.value = authMessage(cause)
    if (
      preferences.mode === 'voice' &&
      preferences.focusSpeech &&
      !preferences.screenReader
    )
      speak(error.value)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="auth-portal">
    <div class="page-heading">
      <h1>로그인</h1>
      <p>기기에 저장한 패스키로 시작하세요.</p>
    </div>
    <p v-if="error" class="error-text auth-error" role="alert">{{ error }}</p>
    <button
      class="button button-primary full-width auth-passkey-button"
      :disabled="busy"
      :aria-busy="busy"
      @click="login"
    >
      <AppIcon name="ShieldCheck" />{{
        busy ? '기기 인증을 기다리고 있어요' : '패스키로 로그인'
      }}
    </button>
    <RouterLink to="/signup" class="button button-secondary full-width"
      >이메일로 회원가입<AppIcon name="ArrowRight" :size="20"
    /></RouterLink>
    <SocialLoginButtons v-if="socialEnabled" @unavailable="error = $event" />
    <div class="auth-links">
      <RouterLink to="/recover"
        >기기를 잃었거나 패스키를 사용할 수 없나요?</RouterLink
      >
    </div>
  </div>
</template>
