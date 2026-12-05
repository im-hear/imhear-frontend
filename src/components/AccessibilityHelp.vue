<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import BaseDialog from './BaseDialog.vue'
import AppIcon from './AppIcon.vue'
import AudioStopButton from './AudioStopButton.vue'
import { preferences, updatePreferences } from '../composables/preferences'
import { audioMessage, speak, stopAudio } from '../composables/audio'

defineProps<{ landing: boolean }>()
const emit = defineEmits<{ close: [] }>()
const narration =
  'ImHear 조작 안내입니다. 웹에서는 Tab 키로 다음 항목, Shift와 Tab 키로 이전 항목으로 이동하고 Enter 키로 선택하세요. 모바일 화면읽기는 좌우로 스와이프해 이동하고 두 번 탭해 선택하세요. 화면읽기를 쓰고 있다면 화면읽기 사용 설정으로 자체 음성을 중지할 수 있어요. 별도 화면읽기 없이 이용하려면 앱 보조 탐색을 켜세요. Escape 키나 안내를 확인했어요 버튼으로 이 안내를 닫을 수 있어요.'
function read() {
  speak(narration)
}
function screenReader(event: Event) {
  updatePreferences({
    screenReader: (event.target as HTMLInputElement).checked,
  })
  stopAudio()
}
function toggleFocusSpeech(event: Event) {
  updatePreferences({ focusSpeech: (event.target as HTMLInputElement).checked })
  stopAudio()
}
onMounted(() => {
  if (!preferences.screenReader) read()
})
onBeforeUnmount(stopAudio)
</script>

<template>
  <BaseDialog
    title="조작 도움말"
    labelledby="accessibility-help-title"
    focus-title
    @close="emit('close')"
  >
    <slot />
    <div class="accessibility-help">
      <p>
        {{
          landing
            ? '모드를 고르기 전에도 듣고, 키보드와 화면읽기로 이용할 수 있어요.'
            : '음성 모드에서도 기본 키보드와 화면읽기 조작을 그대로 사용할 수 있어요.'
        }}
      </p>
      <div class="guide-audio-controls">
        <AudioStopButton label="음성 안내 중지" />
        <button type="button" class="button button-secondary" @click="read">
          <AppIcon name="Volume2" :size="18" />안내 다시 듣기
        </button>
      </div>
      <p class="guide-audio-status" role="status">{{ audioMessage }}</p>
      <p class="fine-print">
        소리가 들리지 않으면 안내 다시 듣기를 눌러주세요. 화면읽기는 직접 켜야
        하며 자동으로 감지하지 않아요.
      </p>
      <label class="guide-option"
        ><input
          type="checkbox"
          :checked="preferences.screenReader"
          @change="screenReader"
        /><span>화면읽기를 사용하고 있어요</span></label
      >
      <p class="fine-print">
        NVDA·VoiceOver·TalkBack과 겹치지 않도록 자체 자동 낭독과 앱 보조 탐색을
        멈춰요.
      </p>
      <section aria-labelledby="guide-keyboard">
        <h3 id="guide-keyboard">웹 · 키보드로 이용하기</h3>
        <dl class="guide-commands">
          <div>
            <dt><kbd>Tab</kbd></dt>
            <dd>다음 조작 항목으로 이동</dd>
          </div>
          <div>
            <dt><kbd>Shift + Tab</kbd></dt>
            <dd>이전 조작 항목으로 이동</dd>
          </div>
          <div>
            <dt><kbd>Enter</kbd></dt>
            <dd>링크·버튼 선택</dd>
          </div>
          <div>
            <dt><kbd>Space</kbd></dt>
            <dd>버튼·토글 조작</dd>
          </div>
          <div>
            <dt><kbd>Esc</kbd></dt>
            <dd>모달 닫기</dd>
          </div>
        </dl>
        <p>
          차트·선택 상자·입력창의 방향키는 해당 항목의 기본 동작을 유지해요.
        </p>
      </section>
      <section aria-labelledby="guide-mobile">
        <h3 id="guide-mobile">모바일 · 스와이프와 터치</h3>
        <p>
          화면읽기를 켠 상태에서 오른쪽 스와이프는 다음, 왼쪽은 이전 항목이에요.
          두 번 탭해 선택하고 화면읽기의 기본 스크롤을 이용해요. 일반 터치도
          가능해요.
        </p>
      </section>
      <section aria-labelledby="guide-assisted">
        <h3 id="guide-assisted">별도 화면읽기 없이 이용한다면</h3>
        <label class="guide-option"
          ><input
            type="checkbox"
            :checked="preferences.focusSpeech"
            :disabled="preferences.screenReader"
            @change="toggleFocusSpeech"
          /><span>초점 이동 시 항목 읽기</span></label
        >
        <p>
          전맹 모드에서는 보조 탐색을 켜지 않아도 초점이 이동한 항목 이름을
          읽어요. 비밀번호 등 입력한 내용은 읽지 않아요. 마이크 인식 중에는 중복
          낭독하지 않아요.
        </p>
        <label class="guide-option"
          ><input
            type="checkbox"
            :checked="preferences.assistedNavigation"
            :disabled="preferences.screenReader"
            @change="
              updatePreferences({
                assistedNavigation: ($event.target as HTMLInputElement).checked,
              })
            "
          /><span>앱 보조 탐색 사용</span></label
        >
        <p>
          웹에서는 위·아래 방향키로 이동하고 Enter로 선택해요. 모바일에서는 본문
          위의 스와이프 탐색 영역을 좌우로 밀어요. 이전·다음 버튼도 사용할 수
          있어요. 이동한 항목 이름을 읽어드려요.
        </p>
      </section>
      <label class="guide-option"
        ><input
          type="checkbox"
          :checked="preferences.autoHelp"
          @change="
            updatePreferences({
              autoHelp: ($event.target as HTMLInputElement).checked,
            })
          "
        /><span>다음 방문에도 첫 조작 안내 보기</span></label
      >
      <button
        type="button"
        class="button button-primary full-width"
        @click="emit('close')"
      >
        안내를 확인했어요
      </button>
      <p class="fine-print">
        홈과 보기 설정의 음성 모드 안에 있는 도움말 버튼으로 다시 열 수 있어요.
        첫 화면에서도 음성 모드 옆 도움말을 이용할 수 있어요. 상단의 스피커는
        화면 본문 전체를 읽고, 정지 버튼은 음성·효과음·음성 인식을 모두
        중지해요. 마이크와 주문은 이 안내에서 실행하지 않아요.
      </p>
    </div>
  </BaseDialog>
</template>
