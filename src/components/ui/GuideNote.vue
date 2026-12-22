<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
const helpIcon = `${import.meta.env.BASE_URL}assets/illustrations/help-3d.svg`
defineProps<{
  title: string
  icon?:
    | 'passkey'
    | 'ShieldCheck'
    | 'CircleHelp'
    | 'CircleAlert'
    | 'Wallet'
    | 'Bell'
    | 'Mail'
    | 'Volume2'
    | 'Check'
    | 'SlidersHorizontal'
}>()
</script>
<template>
  <div class="guide-note" tabindex="0" data-narration>
    <div class="guide-title">
      <ThreeDIcon v-if="icon === 'passkey'" kind="passkey" :size="28" />
      <img
        v-else-if="!icon || icon === 'CircleHelp'"
        :src="helpIcon"
        alt=""
        width="26"
        height="26"
      />
      <AppIcon v-else :name="icon" :size="26" />
      <strong>{{ title }}</strong>
    </div>
    <div><slot /></div>
  </div>
</template>
<style scoped>
.guide-note {
  background: var(--blue-soft);
  color: var(--ink);
  padding: 16px;
  border-radius: 14px;
  font-size: 1.125rem;
  line-height: 1.6;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
.guide-title {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-bottom: 6px;
  color: var(--down);
  font-size: 1.25rem;
  line-height: 1.4;
}
.guide-title svg,
.guide-title img {
  flex: none;
  margin-top: calc(0.7em - 13px);
}
</style>
