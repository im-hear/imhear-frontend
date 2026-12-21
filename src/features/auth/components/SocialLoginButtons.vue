<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import {
  socialLoginDestination,
  type SocialProvider,
} from '@/features/auth/utils/socialAuth'

const emit = defineEmits<{ unavailable: [message: string] }>()
const pending = ref<SocialProvider | null>(null)
function resetPending() {
  pending.value = null
}
onMounted(() => window.addEventListener('pageshow', resetPending))
onUnmounted(() => window.removeEventListener('pageshow', resetPending))
const providers = [
  {
    id: 'kakao',
    label: '카카오 로그인',
    name: '카카오',
    icon: '/assets/auth/kakao-symbol.svg',
  },
  {
    id: 'google',
    label: 'Google로 계속하기',
    name: 'Google',
    icon: '/assets/auth/google-symbol.png',
  },
] as const

function start(provider: (typeof providers)[number]) {
  const destination = socialLoginDestination(
    provider.id,
    import.meta.env.VITE_SOCIAL_LOGIN_ENABLED === 'true',
  )
  if (!destination) {
    emit(
      'unavailable',
      `${provider.name} 로그인 연결을 준비하고 있어요. 아직 계정을 생성하거나 로그인하지 않았어요. 이메일 화면을 이용하거나 로그인 없이 둘러볼 수 있어요.`,
    )
    return
  }
  pending.value = provider.id
  window.location.assign(destination)
}
</script>

<template>
  <div class="social-login" role="group" aria-label="소셜 계정으로 계속하기">
    <button
      v-for="provider in providers"
      :key="provider.id"
      type="button"
      class="social-login-button"
      :class="`social-login-button--${provider.id}`"
      :disabled="pending !== null"
      :aria-busy="pending === provider.id"
      @click="start(provider)"
    >
      <img
        :src="provider.icon"
        alt=""
        aria-hidden="true"
        width="22"
        height="22"
      />
      <span>{{
        pending === provider.id ? '로그인 화면으로 이동 중…' : provider.label
      }}</span>
    </button>
  </div>
</template>
