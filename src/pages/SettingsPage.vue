<script setup lang="ts">
import { useRoute } from 'vue-router'
import ModeSwitch from '../components/ModeSwitch.vue'
import AppIcon from '../components/AppIcon.vue'
import FontSizeControl from '../components/FontSizeControl.vue'
import SettingChoice from '../components/SettingChoice.vue'
import PwaInstall from '../components/PwaInstall.vue'
import { preferences, updatePreferences } from '../composables/preferences'
import { stopAudio } from '../composables/audio'
import { showToast } from '../composables/toast'
const route = useRoute()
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
function changeNarration(key: 'screenReader' | 'focusSpeech', value: boolean) {
  updatePreferences({ [key]: value })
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
    </div>
    <section class="panel">
      <h2>이용 모드</h2>
      <ModeSwitch />
    </section>
    <section class="panel font-size-panel">
      <h2>글자 크기</h2>
      <FontSizeControl />
      <div v-if="preferences.mode !== 'voice'" class="type-preview">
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
            v-if="preferences.mode !== 'voice'"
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
        <SettingChoice
          v-if="preferences.mode === 'voice'"
          :value="preferences.speech"
          labelledby="tts-label"
          @change="toggleAudioSetting('speech')"
        />
        <button
          v-else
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
        <SettingChoice
          v-if="preferences.mode === 'voice'"
          :value="preferences.sound"
          labelledby="sound-label"
          @change="toggleAudioSetting('sound')"
        />
        <button
          v-else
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
        <SettingChoice
          v-if="preferences.mode === 'voice'"
          :value="preferences.tripleTap"
          labelledby="triple-tap-label"
          @change="toggleVoiceShortcut"
        />
        <button
          v-else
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
    <section
      id="voice-controls"
      class="panel"
      aria-labelledby="voice-controls-title"
    >
      <h2 id="voice-controls-title">조작·화면읽기</h2>
      <div class="setting-row">
        <div>
          <strong id="reader-label">안내 방식</strong>
          <p>화면읽기를 선택하면 앱의 자동 낭독을 꺼요.</p>
        </div>
        <SettingChoice
          :value="preferences.screenReader"
          labelledby="reader-label"
          enabled-label="화면읽기"
          disabled-label="앱 음성"
          @change="changeNarration('screenReader', $event)"
        />
      </div>
      <div class="setting-row">
        <div>
          <strong id="focus-speech-label">초점 이동 시 항목 읽기</strong>
          <p>선택한 항목 이름을 읽어요. 비밀번호는 읽지 않아요.</p>
        </div>
        <SettingChoice
          :value="preferences.focusSpeech"
          labelledby="focus-speech-label"
          :disabled="preferences.screenReader"
          @change="changeNarration('focusSpeech', $event)"
        />
      </div>
      <div class="setting-row">
        <div>
          <strong id="assisted-label">앱 보조 탐색</strong>
          <p>방향키·스와이프 영역·이전/다음 버튼으로 이동해요.</p>
        </div>
        <SettingChoice
          :value="preferences.assistedNavigation"
          labelledby="assisted-label"
          :disabled="preferences.screenReader"
          enabled-label="보조 탐색"
          disabled-label="기본 조작"
          @change="updatePreferences({ assistedNavigation: $event })"
        />
      </div>
      <div class="setting-row">
        <div><strong id="auto-help-label">첫 조작 안내</strong></div>
        <SettingChoice
          :value="preferences.autoHelp"
          labelledby="auto-help-label"
          enabled-label="매번 안내"
          disabled-label="필요할 때"
          @change="updatePreferences({ autoHelp: $event })"
        />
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
