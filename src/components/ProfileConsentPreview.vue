<script setup lang="ts">
import { ref } from 'vue'

// A non-persistent preview, not a server consent record or survey response.
const choice = ref<'agree' | 'decline' | null>(null)
</script>

<template>
  <fieldset class="profile-consent">
    <legend>[선택] 투자성향 분석·활용</legend>
    <p id="profile-consent-purpose">
      AI 자산 추천과 내 투자성향에 비해 위험이 높은 상품을 안내하는 데 사용해요.
      동의하지 않아도 기본 서비스를 이용할 수 있어요.
    </p>
    <div class="profile-consent-options">
      <label>
        <input
          v-model="choice"
          type="radio"
          name="profile-consent"
          value="agree"
          aria-describedby="profile-consent-purpose"
        />
        <span>동의해요</span>
      </label>
      <label>
        <input
          v-model="choice"
          type="radio"
          name="profile-consent"
          value="decline"
          aria-describedby="profile-consent-purpose"
        />
        <span>동의하지 않을게요</span>
      </label>
    </div>
    <p
      v-if="choice === 'decline'"
      class="profile-consent-feedback"
      role="status"
    >
      투자성향을 묻거나 추정하지 않아요.
    </p>
    <p
      v-else-if="choice === 'agree'"
      class="profile-consent-feedback"
      role="status"
    >
      기능 준비 중으로, 지금은 설문을 받지 않아요.
    </p>
    <p class="fine-print">
      동의 화면 미리보기예요. 지금 선택은 저장하지 않으며, 실제 가입 시 다시
      확인해요. 상품 자체의 위험 안내는 동의 여부와 관계없이 제공해요.
    </p>
  </fieldset>
</template>
