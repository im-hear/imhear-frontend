<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import LoginPanel from '@/features/auth/components/LoginPanel.vue'
import EnrollmentForm from '@/features/auth/components/EnrollmentForm.vue'
const route = useRoute()
const login = computed(() => route.name === 'login')
</script>
<template>
  <div class="page auth-page page-enter">
    <RouterLink to="/" class="back-link"
      ><AppIcon name="ArrowLeft" :size="20" />이용 모드</RouterLink
    >
    <LoginPanel v-if="login" />
    <EnrollmentForm
      v-else
      :key="String(route.name)"
      :recovery="route.name === 'recover' || route.name === 'passkey-recovery'"
      :device-recovery="route.name === 'passkey-recovery'"
    />
    <RouterLink to="/home" class="text-button full-width auth-browse"
      >로그인 없이 둘러보기<AppIcon name="ArrowRight" :size="18"
    /></RouterLink>
  </div>
</template>
