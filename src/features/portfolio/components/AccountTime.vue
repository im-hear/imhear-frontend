<script setup lang="ts">
defineProps<{ value: string }>()
const formatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'medium',
  timeStyle: 'medium',
})
</script>
<template>
  <time :datetime="value"
    >{{ formatter.format(new Date(value)) }} 조회 (한국 시간)</time
  >
</template>
<style scoped>
time {
  display: block;
  color: var(--muted);
  font-size: 0.875rem;
  line-height: 1.6;
}
</style>
