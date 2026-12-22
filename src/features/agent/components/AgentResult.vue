<script setup lang="ts">
import { computed } from 'vue'
import type { Message } from '../stores/conversation'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import StockLogo from '@/features/stock/components/StockLogo.vue'
import { findStock } from '@/features/stock/utils/stockCatalog'
import { describeChange } from '@/features/stock/utils/quote'
import { isRestQuote, providerName } from '@/features/stock/api/market.api'
import { formatWon } from '@/utils/format'
import { followUpSuggestions } from '../utils/suggestions'

const props = defineProps<{ message: Message }>()
const emit = defineEmits<{ suggest: [question: string] }>()
const suggestions = computed(() => followUpSuggestions(props.message))
const stock = computed(() => findStock(props.message.symbol ?? ''))
const quote = computed(() => props.message.quote)
const change = computed(() => quote.value && describeChange(quote.value))
const destination = computed(() =>
  props.message.link?.title ? props.message.link : undefined,
)
const links = computed(() =>
  [props.message.link, props.message.disclosureLink].filter(
    (link) => link !== undefined,
  ),
)
const labels = {
  running: '조회 중',
  done: '조회 완료',
  linked: '바로가기',
  unavailable: '확인 필요',
  clarify: '입력 필요',
  stopped: '중지됨',
}
const time = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
</script>
<template>
  <section v-for="tool in message.tools" :key="tool.title" class="tool-card">
    <div class="top">
      <ThreeDIcon
        v-if="destination?.icon && 'kind' in destination.icon"
        :kind="destination.icon.kind"
        :size="36"
      />
      <AppIcon
        v-else-if="destination?.icon && 'name' in destination.icon"
        :name="destination.icon.name"
        :class="{ 'settings-icon': destination.icon.name === 'Settings' }"
        :size="22"
      />
      <StockLogo v-else-if="stock" :stock="stock" :size="36" />
      <AppIcon
        v-else
        :name="message.symbol ? 'ChartNoAxesCombined' : 'Bot'"
        :size="22"
      />
      <div class="identity">
        <strong>{{
          destination?.title ??
          (tool.title === '화면 이동 안내'
            ? tool.title
            : (stock?.name ??
              (message.symbol
                ? '종목 ' + message.symbol
                : '에이전트 안내')))
        }}</strong>
        <small v-if="stock"
          >{{ destination ? stock.name + ' · ' : '' }}{{ stock.symbol }} ·
          {{ stock.market.split(' · ')[0] }}</small
        >
      </div>
      <span
        class="tool-status"
        :role="tool.state === 'running' ? 'status' : undefined"
      >
        <AppIcon
          v-if="tool.state === 'running'"
          name="LoaderCircle"
          class="spinning"
          :size="16"
        />
        {{
          message.orderSide
            ? '모의주문'
            : tool.title === '시장 분석'
              ? tool.detail
              : labels[tool.state]
        }}
      </span>
    </div>
    <div v-if="quote" class="answer-text">
      <div class="numbers">
        <strong>{{ formatWon(quote.price) }}</strong>
        <span v-if="change?.direction" :class="change.direction"
          >전일 대비 {{ change.amount }} ({{ change.rate }})</span
        >
      </div>
      <p v-if="quote.sample">검증용 재생 데이터 · 실제 시세 아님</p>
      <p v-else-if="quote.status === 'future'">
        시세 기준 시각을 확인해야 해요.
      </p>
      <p v-else-if="quote.status === 'stale'">
        시세가 지연되어 마지막 체결가를 표시해요.
      </p>
      <small
        >{{ providerName(quote.source) }}
        {{ isRestQuote(quote) ? 'REST · 체결 기준 시각 미제공' : '체결' }}
      </small>
      <small
        >{{ time.format(new Date(quote.asOf ?? quote.receivedAt)) }}
        {{ quote.asOf ? '기준' : '조회' }} (한국 시간)</small
      >
      <small v-if="!change?.direction">{{ change?.spoken }}</small>
    </div>
    <template v-else>
      <div v-if="message.orderSide" class="order">
        <ThreeDIcon kind="passkey" :size="32" />
        <div>
          <strong
            >{{ message.orderSide === 'sell' ? '매도' : '매수' }} 초안</strong
          ><small>금액·수량 확인 후 패스키 승인</small>
        </div>
      </div>
      <p v-if="message.answer" class="answer-text">{{ message.answer }}</p>
      <small v-if="message.evidence">{{ message.evidence }}</small>
    </template>
    <div v-if="links.length && tool.state !== 'stopped'" class="links">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="result-link"
      >
        <ThreeDIcon
          v-if="link.icon && 'kind' in link.icon"
          :kind="link.icon.kind"
          :size="32"
        />
        <AppIcon
          v-else
          :name="
            link.icon && 'name' in link.icon
              ? link.icon.name
              : message.orderSide
                ? 'Wallet'
                : 'ChartNoAxesCombined'
          "
          :size="18"
          :class="{
            'settings-icon':
              link.icon && 'name' in link.icon && link.icon.name === 'Settings',
          }"
        />
        <span class="result-label">{{ link.label }}</span>
        <AppIcon name="ArrowUpRight" :size="17" />
      </RouterLink>
    </div>
  </section>
  <div
    v-if="suggestions.length"
    class="follow-ups"
    role="group"
    aria-label="추천 키워드"
  >
    <div class="follow-up-heading">
      <span class="follow-up-mark" aria-hidden="true">
        <AppIcon name="CircleHelp" :size="17" />
      </span>
      <div>
        <strong>추천 키워드</strong>
        <p>키워드를 선택하면 질문을 이어서 쓸 수 있어요.</p>
      </div>
    </div>
    <div class="follow-up-chips">
      <button
        v-for="suggestion in suggestions"
        :key="suggestion.question"
        type="button"
        @click="emit('suggest', suggestion.question)"
      >
        {{ suggestion.label }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.settings-icon {
  color: var(--muted);
  flex-shrink: 0;
}
.tool-card {
  display: grid;
  gap: 14px;
  max-width: 34rem;
  border-radius: 20px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 4px 16px rgb(25 56 100 / 4%);
  padding: clamp(14px, 3vw, 22px);
  word-break: keep-all;
  overflow-wrap: anywhere;
}
.top,
.numbers,
.order,
.result-link,
.tool-status {
  display: flex;
  align-items: center;
  gap: 10px;
}
.top,
.numbers {
  flex-wrap: wrap;
}
.identity {
  flex: 1 1 6rem;
}
small {
  display: block;
  color: var(--muted);
  font-size: 0.84rem;
  line-height: 1.55;
}
.tool-status {
  font-size: 0.8rem;
  font-weight: 650;
  background: var(--soft);
  color: var(--muted);
  border-radius: 20px;
  padding: 4px 10px;
}
.answer-text {
  line-height: 1.65;
  margin: 0;
}
.numbers {
  gap: 4px 12px;
  margin-bottom: 6px;
  font-weight: 650;
  font-size: 0.92rem;
}
.numbers strong {
  font-size: 1.65rem;
  line-height: 1.35;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}
.UP {
  color: var(--up);
}
.DOWN {
  color: var(--down);
}
.order {
  background: var(--soft);
  border-radius: 12px;
  padding: 12px;
}
.links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: 8px;
}
.result-link {
  color: var(--focus);
  background: var(--blue-soft);
  border-radius: 12px;
  padding: 9px 12px;
  min-height: 46px;
  font-weight: 650;
  font-size: 0.95rem;
}
.result-label {
  flex: 1;
  min-width: 0;
}
.result-link:hover {
  text-decoration: underline;
}
.result-link svg {
  flex: none;
}
.follow-ups {
  display: grid;
  gap: 12px;
  max-width: 34rem;
  margin: 18px 0 10px;
  padding: clamp(12px, 4vw, 18px);
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--blue-soft);
  overflow-wrap: anywhere;
}
.follow-up-heading {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.follow-up-mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  color: var(--focus);
  background: var(--surface);
}
.follow-up-heading strong {
  color: var(--ink);
  line-height: 1.4;
}
.follow-up-heading p {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 1.5;
}
.follow-up-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.follow-ups button {
  min-height: 48px;
  min-width: min(5.25rem, 100%);
  max-width: 100%;
  padding: 8px 13px;
  border: 1px solid var(--control-line);
  border-radius: 24px;
  color: var(--focus);
  background: var(--surface);
  font-weight: 650;
  overflow-wrap: anywhere;
}
.follow-ups button:hover {
  background: var(--blue-soft);
  border-color: var(--focus);
}
</style>
