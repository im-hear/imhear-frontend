<script setup lang="ts">
import GuideNote from '@/components/ui/GuideNote.vue'
import { storeToRefs } from 'pinia'
import { usePwaStore } from '@/stores/pwa'
const pwa = usePwaStore()
const { installed, canInstall, installing, offlineReady, message } =
  storeToRefs(pwa)
</script>
<template>
  <section class="panel" aria-labelledby="pwa-install-title">
    <h2 id="pwa-install-title">앱으로 이용하기</h2>
    <p v-if="installed">홈 화면에 추가된 ImHear를 이용하고 있어요.</p>
    <template v-else>
      <p class="section-caption">
        홈 화면에 추가하면 앱처럼 바로 열 수 있어요.
      </p>
      <button
        v-if="canInstall || installing"
        type="button"
        class="button button-primary"
        :disabled="installing"
        @click="pwa.install"
      >
        {{ installing ? '설치 확인 중' : 'ImHear 앱 설치' }}
      </button>
      <div v-else class="setting-help">
        <p>
          <strong>iPhone·iPad</strong><br />Safari의 공유 메뉴에서 ‘홈 화면에
          추가’를 선택하세요.
        </p>
        <p>
          <strong>Android·PC</strong><br />브라우저 메뉴에서 ‘앱 설치’ 또는 ‘홈
          화면에 추가’를 선택하세요.
        </p>
      </div>
    </template>
    <GuideNote title="인터넷 연결이 필요한 기능">
      {{ offlineReady ? '오프라인 기본 화면이 준비됐어요. ' : '' }}시세·잔고
      조회와 음성 인식에는 인터넷 연결이 필요해요.
    </GuideNote>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>
