<script setup lang="ts">
import ModeSwitch from '@/features/accessibility/components/ModeSwitch.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FontSizeControl from '@/features/accessibility/components/FontSizeControl.vue'
import SettingChoice from '@/components/ui/SettingChoice.vue'
import PwaInstall from '@/components/common/PwaInstall.vue'
import { usePreferencesStore } from '@/features/accessibility/stores/preferences'
import { stopAudio } from '@/features/accessibility/stores/audio'
import { useToastStore } from '@/stores/toast'
const { preferences, updatePreferences } = usePreferencesStore()
const { showToast } = useToastStore()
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
    title: '설정',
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
    <div class="page-heading settings-heading">
      <AppIcon name="Settings" :size="28" class="settings-icon" />
      <h1>설정</h1>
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
    <section class="panel contrast-panel">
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
        <SettingChoice
          v-if="preferences.mode === 'voice'"
          :value="preferences.speech"
          labelledby="tts-label"
          aria-describedby="tts-help"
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
          aria-describedby="sound-help"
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
          <strong id="agent-key-label">A 키로 에이전트 호출</strong>
          <p id="agent-key-help">
            음성 모드에서 사용해요. 입력 중이거나 화면읽기를 사용하면 동작하지
            않아요.
          </p>
        </div>
        <SettingChoice
          :value="preferences.agentShortcut"
          labelledby="agent-key-label"
          aria-describedby="agent-key-help"
          @change="updatePreferences({ agentShortcut: $event })"
        />
      </div>
      <div class="setting-row">
        <div>
          <strong id="triple-tap-label">세 번 터치로 음성 호출</strong>
          <p id="triple-tap-help">
            음성 모드에서는 화면의 빈 곳을 세 번 터치해요. 화면읽기를 사용하면
            에이전트 버튼을 눌러주세요.
          </p>
        </div>
        <SettingChoice
          v-if="preferences.mode === 'voice'"
          :value="preferences.tripleTap"
          labelledby="triple-tap-label"
          aria-describedby="triple-tap-help"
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
          <p id="reader-help">화면읽기를 선택하면 앱의 자동 낭독을 꺼요.</p>
        </div>
        <SettingChoice
          :value="preferences.screenReader"
          labelledby="reader-label"
          aria-describedby="reader-help"
          enabled-label="화면읽기"
          disabled-label="앱 음성"
          @change="changeNarration('screenReader', $event)"
        />
      </div>
      <div class="setting-row">
        <div>
          <strong id="focus-speech-label">초점 이동 시 항목 읽기</strong>
          <p id="focus-speech-help">
            {{
              preferences.screenReader
                ? '화면읽기 사용 중에는 앱의 항목 읽기가 꺼져요.'
                : '선택한 항목 이름을 읽어요. 비밀번호는 읽지 않아요.'
            }}
          </p>
        </div>
        <SettingChoice
          :value="preferences.focusSpeech"
          labelledby="focus-speech-label"
          aria-describedby="focus-speech-help"
          :disabled="preferences.screenReader"
          @change="changeNarration('focusSpeech', $event)"
        />
      </div>
    </section>
    <PwaInstall />
    <section class="panel">
      <h2>내 계정</h2>
      <RouterLink class="setting-link" to="/profile"
        >내 프로필 <AppIcon name="ChevronRight"
      /></RouterLink>
      <RouterLink class="setting-link" to="/security"
        >간편인증 등록 <AppIcon name="ChevronRight" /></RouterLink
      ><RouterLink class="setting-link" to="/notifications"
        >알림 설정 <AppIcon name="ChevronRight" /></RouterLink
      ><RouterLink class="setting-link" to="/"
        >시작 화면 보기 <AppIcon name="ChevronRight"
      /></RouterLink>
    </section>
  </div>
</template>
<style scoped>
.settings-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.settings-icon {
  color: var(--muted);
  flex-shrink: 0;
}
.settings-heading h1 {
  margin: 0;
}
.setting-row {
  flex-wrap: wrap;
  gap: 12px;
}
.setting-row > div:first-child {
  flex: 1 1 14rem;
  min-width: 0;
}
.setting-row p {
  line-height: 1.65;
  color: var(--ink);
}
.setting-row .switch {
  margin-inline-start: auto;
}
.setting-link + .setting-link {
  border-top: 1px solid var(--line);
}
</style>
