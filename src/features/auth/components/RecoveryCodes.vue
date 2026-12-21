<script setup lang="ts">
import { ref, watch } from 'vue'
import GuideNote from '@/components/ui/GuideNote.vue'
import { useAuthAnnouncement } from '@/features/auth/utils/announce'
const announceAuth = useAuthAnnouncement()
const props = defineProps<{ codes: readonly string[] }>()
defineEmits<{ done: [] }>()
const message = ref('')
watch(message, (value) => {
  if (value) announceAuth(value)
})
async function copy() {
  try {
    await navigator.clipboard.writeText(props.codes.join('\n'))
    message.value = '복구 코드를 복사했어요.'
  } catch {
    message.value = '복구 코드 입력란에서 전체 선택 후 복사해 주세요.'
  }
}
function download() {
  const url = URL.createObjectURL(
    new Blob(
      [
        "I'm Hear 계정 복구 코드\n코드를 안전하게 보관하고 다른 사람에게 공유하지 마세요.\n\n" +
          props.codes.join('\n'),
      ],
      { type: 'text/plain;charset=utf-8' },
    ),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'imhear-recovery-codes.txt'
  link.click()
  message.value = '브라우저 다운로드에서 복구 코드 파일을 확인해 주세요.'
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>
<template>
  <section class="auth-recovery-codes" aria-label="복구 코드 보관">
    <GuideNote id="codes-guide" title="복구 코드 보관 방법" icon="ShieldCheck"
      >기기를 잃었을 때 필요한 코드예요. 안전한 곳에 저장하고 다른 사람에게
      공유하지 마세요.</GuideNote
    >
    <label for="issued-recovery-codes" class="form-field"
      ><span>복구 코드 8개</span
      ><textarea
        id="issued-recovery-codes"
        aria-describedby="codes-guide"
        readonly
        autocomplete="off"
        spellcheck="false"
        rows="8"
        :value="codes.join('\n')"
        data-read-exclude
      />
    </label>
    <p role="status" aria-live="polite">{{ message }}</p>
    <div class="auth-code-actions">
      <button class="button button-secondary" @click="copy">복사하기</button
      ><button class="button button-secondary" @click="download">
        파일로 저장
      </button>
    </div>
    <button class="button button-primary full-width" @click="$emit('done')">
      완료
    </button>
  </section>
</template>

<style scoped>
.auth-code-actions {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
}
.auth-recovery-codes textarea {
  font-size: 1.125rem;
  border-color: var(--control-line);
}
</style>
