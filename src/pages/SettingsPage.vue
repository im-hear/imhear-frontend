<script setup lang="ts">
import { useRoute } from 'vue-router'
import { computed } from 'vue'
import ModeSwitch from '../components/ModeSwitch.vue'
import AppIcon from '../components/AppIcon.vue'
import AudioStopButton from '../components/AudioStopButton.vue'
import PwaInstall from '../components/PwaInstall.vue'
import { preferences, updatePreferences } from '../composables/preferences'
import { stopAudio } from '../composables/audio'
import { showToast } from '../composables/toast'
const route = useRoute()
const fontSteps = [
  { value: 1, label: '기본', percent: '100' },
  { value: 1.125, label: '조금 크게', percent: '112.5' },
  { value: 1.25, label: '크게', percent: '125' },
  { value: 1.5, label: '더 크게', percent: '150' },
  { value: 2, label: '아주 크게', percent: '200' },
] as const
const fontIndex = computed(() =>
  Math.max(
    0,
    fontSteps.findIndex((step) => step.value === preferences.fontScale),
  ),
)
const fontStep = computed(() => fontSteps[fontIndex.value]!)
function changeFontScale(event: Event) {
  const step = fontSteps[Number((event.target as HTMLInputElement).value)]
  if (step) updatePreferences({ fontScale: step.value })
}
function toggleAudioSetting(key: 'speech' | 'sound') {
  updatePreferences({ [key]: !preferences[key] })
  stopAudio()
  const label = key === 'speech' ? '페이지 음성 안내' : '차트 효과음'
  showToast(`${label}를 ${preferences[key] ? '켰어요' : '껐어요'}.`, {
    title: '소리 설정',
    icon: 'Volume2',
  })
}
function changeTheme(theme: (typeof themes)[number]) {
  if (preferences.theme === theme.value) return
  updatePreferences({ theme: theme.value })
  showToast(`${theme.label} 화면으로 변경했어요.`, {
    title: '보기 설정',
    icon: 'Settings',
  })
}
function toggleVoiceShortcut() {
  updatePreferences({ tripleTap: !preferences.tripleTap })
  showToast(
    `세 번 터치 음성 호출을 ${preferences.tripleTap ? '켰어요' : '껐어요'}.`,
    { title: '음성 호출', icon: 'Settings' },
  )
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
    </div>
    <section class="panel">
      <h2>이용 모드</h2>
      <ModeSwitch />
    </section>
    <section class="panel">
      <h2>글자 크기</h2>
      <div class="font-scale-control">
        <label for="font-scale" class="font-scale-label"
          ><span>화면 글자 크기</span
          ><output
            for="font-scale"
            class="font-scale-current"
            aria-hidden="true"
            >{{ fontStep.percent }}%</output
          ></label
        >
        <input
          id="font-scale"
          class="font-scale-slider"
          type="range"
          min="0"
          max="4"
          step="1"
          :value="fontIndex"
          :aria-valuetext="`${fontStep.label}, ${fontStep.percent}퍼센트`"
          aria-describedby="font-scale-help"
          :style="{ '--range-fill': `${fontIndex * 25}%` }"
          @input="changeFontScale"
          @change="
            showToast(`글자 크기를 ${fontStep.percent}%로 변경했어요.`, {
              title: '보기 설정',
              icon: 'Settings',
            })
          "
        />
        <div class="font-scale-limits" aria-hidden="true">
          <span>기본 100%</span><span>아주 크게 200%</span>
        </div>
        <p id="font-scale-help" class="fine-print">
          가로 바를 움직이거나 방향키로 5단계를 조절해요.
        </p>
      </div>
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
          @click="changeTheme(theme)"
        >
          <span
            class="theme-preview"
            aria-hidden="true"
            :class="`theme-preview--${theme.value}`"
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
            페이지 제목을 읽어요. 화면읽기와 음성이 겹치면 꺼주세요.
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
      <AudioStopButton class="full-width" label="재생 중인 소리 모두 중지" />
    </section>
    <section class="panel">
      <h2>음성 호출</h2>
      <div class="setting-row">
        <div>
          <strong id="triple-tap-label">세 번 터치로 음성 호출</strong>
          <p id="triple-tap-help">
            에이전트 화면을 빠르게 세 번 터치해요. 음성 대화 버튼도 사용할 수
            있어요.
          </p>
        </div>
        <button
          class="switch"
          type="button"
          role="switch"
          :aria-checked="preferences.tripleTap"
          aria-labelledby="triple-tap-label"
          aria-describedby="triple-tap-help"
          @click="toggleVoiceShortcut"
        >
          <span />
        </button>
      </div>
    </section>
    <PwaInstall v-if="route.name !== 'setup'" />
    <section v-if="route.name !== 'setup'" class="panel">
      <h2>내 계정</h2>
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
        >로그인 없이 둘러보기</RouterLink
      >
    </div>
    <p class="fine-print">보기 설정은 이 기기에 저장돼요.</p>
  </div>
</template>
