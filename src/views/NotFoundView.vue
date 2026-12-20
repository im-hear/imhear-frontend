<script setup lang="ts">
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
</script>
<template>
  <div class="page empty-state">
    <ThreeDIcon kind="shield" :size="144" />
    <h1>페이지를 찾을 수 없어요</h1>
    <p>주소를 다시 확인하거나 홈으로 돌아가주세요.</p>
    <RouterLink to="/home" class="button button-primary"
      >홈으로 돌아가기</RouterLink
    >
  </div>
</template>
