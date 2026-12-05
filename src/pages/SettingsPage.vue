<script setup lang="ts">
import { useRoute } from 'vue-router'
import ModeSwitch from '../components/ModeSwitch.vue'
import AppIcon from '../components/AppIcon.vue'
import { preferences, updatePreferences } from '../composables/preferences'
import { stopAudio } from '../composables/audio'
const route = useRoute()
function toggleAudioSetting(key: 'speech' | 'sound') {
  updatePreferences({ [key]: !preferences[key] })
  stopAudio()
}
const themes = [
  { value: 'default', label: '기본', note: '밝고 차분하게' },
  { value: 'light', label: '밝은 고대비', note: '또렷한 글자와 경계' },
  { value: 'dark', label: '어두운 고대비', note: '어두운 배경, 밝은 글자' },
] as const
</script>
<template>
  <div class="page settings-page page-enter">
    <div class="page-heading">
      <h1>
        {{ route.name === 'setup' ? '나에게 편한 화면으로' : '보기 설정' }}
      </h1>
      <p>글자, 대비, 소리를 각각 조절해보세요.<br />언제든 바꿀 수 있어요.</p>
    </div>
    <section class="panel">
      <h2>이용 모드</h2>
      <p class="section-caption">두 모드에서 같은 정보와 기능을 이용해요.</p>
      <ModeSwitch />
      <p class="setting-help">
        음성 모드에서도 휴대폰 화면 읽기 기능의 기본 탐색을 그대로 사용할 수
        있어요.
      </p>
    </section>
    <section class="panel">
      <h2>글자 크기</h2>
      <label class="form-field"
        ><span>화면 글자 크기</span
        ><select
          :value="preferences.fontScale"
          @change="
            updatePreferences({
              fontScale: Number(($event.target as HTMLSelectElement).value),
            })
          "
        >
          <option :value="1">기본 · 100%</option>
          <option :value="1.125">조금 크게 · 112.5%</option>
          <option :value="1.25">크게 · 125%</option>
          <option :value="1.5">더 크게 · 150%</option>
          <option :value="2">아주 크게 · 200%</option>
        </select></label
      >
      <div class="type-preview">
        <span>지금 보고 있는 가격</span><strong class="numeric">72,300원</strong
        ><span class="price-up">상승 +1.26%</span>
      </div>
    </section>
    <section class="panel">
      <h2>화면 대비</h2>
      <div class="theme-options" role="group" aria-label="화면 대비">
        <button
          v-for="theme in themes"
          :key="theme.value"
          :aria-pressed="preferences.theme === theme.value"
          @click="updatePreferences({ theme: theme.value })"
        >
          <span class="theme-preview" :class="`theme-preview--${theme.value}`"
            >가</span
          ><span
            ><strong>{{ theme.label }}</strong
            ><span>{{ theme.note }}</span></span
          ><AppIcon v-if="preferences.theme === theme.value" name="Check" />
        </button>
      </div>
    </section>
    <section class="panel">
      <h2>음성·효과음</h2>
      <div class="setting-row">
        <div>
          <strong id="tts-label">페이지 음성 안내</strong>
          <p id="tts-help">
            이동한 페이지의 제목을 읽어요. 화면 읽기 기능과 겹치면 꺼주세요.
            직접 누르는 읽기 버튼은 별도로 사용할 수 있어요.
          </p>
        </div>
        <button
          class="switch"
          type="button"
          role="switch"
          :aria-checked="preferences.speech"
          aria-labelledby="tts-label"
          aria-describedby="tts-help"
          @click="toggleAudioSetting('speech')"
        >
          <span />
        </button>
      </div>
      <div class="setting-row">
        <div>
          <strong id="sound-label">차트 효과음</strong>
          <p id="sound-help">직접 차트를 탐색할 때 변화를 소리로 알려줘요.</p>
        </div>
        <button
          class="switch"
          type="button"
          role="switch"
          :aria-checked="preferences.sound"
          aria-labelledby="sound-label"
          aria-describedby="sound-help"
          @click="toggleAudioSetting('sound')"
        >
          <span />
        </button>
      </div>
      <button class="button button-secondary full-width" @click="stopAudio">
        <AppIcon name="Square" :size="18" />재생 중인 소리 모두 중지
      </button>
    </section>
    <section class="panel">
      <h2>음성 호출</h2>
      <div class="setting-row">
        <div>
          <strong id="triple-tap-label">세 번 터치로 음성 호출</strong>
          <p id="triple-tap-help">
            투자 에이전트 화면의 글자나 빈 곳을 빠르게 세 번 터치해요. 화면 읽기
            기능을 사용할 때는 음성 대화 버튼으로도 시작할 수 있어요.
          </p>
        </div>
        <button
          class="switch"
          type="button"
          role="switch"
          :aria-checked="preferences.tripleTap"
          aria-labelledby="triple-tap-label"
          aria-describedby="triple-tap-help"
          @click="updatePreferences({ tripleTap: !preferences.tripleTap })"
        >
          <span />
        </button>
      </div>
    </section>
    <section v-if="route.name !== 'setup'" class="panel">
      <h2>내 계정</h2>
      <p class="muted">현재 미리보기로 이용하고 있어요.</p>
      <RouterLink class="setting-link" to="/profile"
        >내 프로필 <AppIcon name="ChevronRight"
      /></RouterLink>
      <RouterLink class="setting-link" to="/login"
        >로그인·패스키 <AppIcon name="ChevronRight" /></RouterLink
      ><RouterLink class="setting-link" to="/notifications"
        >알림 설정 <AppIcon name="ChevronRight" /></RouterLink
      ><RouterLink class="setting-link" to="/"
        >시작 화면 보기 <AppIcon name="ChevronRight"
      /></RouterLink>
    </section>
    <div v-if="route.name === 'setup'" class="setup-actions">
      <RouterLink to="/login" class="button button-primary full-width"
        >이 설정으로 계속하기 <AppIcon name="ArrowRight" /></RouterLink
      ><RouterLink to="/home" class="text-button"
        >로그인 없이 미리보기</RouterLink
      >
    </div>
    <p class="fine-print">
      보기 설정은 이 기기에 저장돼요. 계정·비밀번호·대화 내용은 저장하지 않아요.
    </p>
  </div>
</template>
