<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ThreeDIcon from '@/components/common/ThreeDIcon.vue'
import AlertStocks from '@/features/notifications/components/AlertStocks.vue'
import SettingChoice from '@/components/ui/SettingChoice.vue'
import AlertStockPicker from '@/features/notifications/components/AlertStockPicker.vue'
import { getQuote } from '@/features/stock/api/market.api'
import { findStock } from '@/features/stock/utils/stockCatalog'
import PushSettings from '@/features/notifications/components/PushSettings.vue'
import { useNotificationsStore } from '@/features/notifications/stores/notifications'
import { useAuthSession } from '@/features/auth/stores/session'
import { useWatchlistStore } from '@/features/watchlist/stores/watchlist'

const auth = useAuthSession()
const watchlist = useWatchlistStore()
const restoring = ref(!auth.state.member)
const restoreFailed = ref(false)
async function restore() {
  restoring.value = !auth.state.member
  restoreFailed.value = false
  try {
    await auth.restore()
  } catch {
    restoreFailed.value = true
  } finally {
    restoring.value = false
  }
}
onMounted(restore)
const kinds = {
  PRICE: {
    title: '목표 가격',
    icon: 'ChartNoAxesCombined',
    path: (s: string) => '/stocks/' + s,
  },
  ORDER: { title: '모의주문', icon: 'Wallet', path: () => '/orders' },
  NEWS: {
    title: '뉴스',
    icon: 'Newspaper',
    path: (s: string) => '/news?symbol=' + s + '&type=news',
  },
  DISCLOSURE: {
    title: '공시',
    icon: 'Bell',
    path: (s: string) => '/news?symbol=' + s + '&type=disclosures',
  },
} as const
const inbox = useNotificationsStore()
const differentList = computed(
  () =>
    (inbox.newsAlerts || inbox.disclosureAlerts) &&
    (inbox.watched.length !== watchlist.watched.length ||
      inbox.watched.some((code) => !watchlist.watched.includes(code))),
)
const tab = ref('알림 내역')
const symbol = ref('005930')
const direction = ref<'ABOVE' | 'BELOW'>('ABOVE')
const target = ref('')
const invalid = ref('')
const feedback = ref('')
const priceField = ref<HTMLInputElement>()
const alertHeading = ref<HTMLElement>()
const fullDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
function compactDate(value: string) {
  const kst = (date: Date) =>
    new Date(date.getTime() + 9 * 3600000).toISOString()
  const stamp = kst(new Date(value))
  const today = kst(new Date())
  const day = stamp.slice(0, 10)
  const prefix =
    day === today.slice(0, 10)
      ? '오늘'
      : day
          .slice(day.slice(0, 4) === today.slice(0, 4) ? 5 : 0)
          .replaceAll('-', '.')
  return prefix + ' ' + stamp.slice(11, 16)
}
watch([tab, () => auth.state.member?.id], () => {
  feedback.value = ''
  invalid.value = ''
})
const reselect = ref(0)
const quoteLoading = ref(false)
const quoteHint = ref('')
const edited = ref(false)
function editTarget() {
  edited.value = true
  invalid.value = ''
}
watch(
  [symbol, reselect, () => auth.state.member?.id],
  () => {
    target.value = ''
    edited.value = false
    invalid.value = ''
    feedback.value = ''
  },
  { flush: 'sync' },
)
watch(
  [symbol, tab, () => auth.state.member?.id, reselect],
  async ([code, activeTab, member], _, onCleanup) => {
    quoteLoading.value = false
    quoteHint.value = ''
    if (activeTab !== '알림 설정' || !member) return
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    if (!edited.value) target.value = ''
    quoteLoading.value = true
    try {
      const quote = await getQuote(code, controller.signal)
      if (controller.signal.aborted) return
      if (
        quote.sample ||
        quote.status === 'sample' ||
        quote.status === 'future'
      ) {
        quoteHint.value = '시세를 확인할 수 없어요. 직접 입력해 주세요.'
        return
      }
      const label =
        quote.status === 'fresh'
          ? '현재가'
          : quote.status === 'stale'
            ? '마지막 체결가'
            : '최근 조회가'
      quoteHint.value =
        label + ' ' + Number(quote.price).toLocaleString('ko-KR') + '원'
      if (!edited.value) {
        target.value = quote.price
        invalid.value = ''
      }
    } catch {
      if (!controller.signal.aborted)
        quoteHint.value = '시세 조회 실패 · 직접 입력해 주세요.'
    } finally {
      if (!controller.signal.aborted) quoteLoading.value = false
    }
  },
)
async function openSettings() {
  tab.value = '알림 설정'
  await nextTick()
  alertHeading.value?.focus()
}
async function save(action: Promise<boolean>, message: string) {
  feedback.value = ''
  const ok = await action
  if (ok) feedback.value = message
  return ok
}
async function addRule() {
  feedback.value = ''
  if (
    !/^\d+$/.test(target.value) ||
    Number(target.value) <= 0 ||
    Number(target.value) > 999999999999
  ) {
    invalid.value =
      '목표 가격은 1원부터 999,999,999,999원까지 정수로 입력해주세요.'
    priceField.value?.focus()
    return
  }
  if (
    await save(
      inbox.addRule(symbol.value, direction.value, Number(target.value)),
      '목표 가격 알림을 등록했어요.',
    )
  ) {
    target.value = ''
    edited.value = quoteLoading.value
  }
}
</script>
<template>
  <div class="page page-enter" :data-loading="inbox.saving || undefined">
    <div class="page-heading">
      <h1>알림</h1>
      <p>관심 종목 소식과 모의주문 상태를 확인하세요.</p>
    </div>
    <p v-if="restoring" class="loading-status" role="status">
      로그인 상태를 확인하고 있어요.
    </p>
    <section v-else-if="!inbox.authenticated" class="panel empty-state">
      <ThreeDIcon kind="bell" :size="132" />
      <template v-if="restoreFailed">
        <h2>로그인 상태를 확인하지 못했어요</h2>
        <button class="button button-secondary" @click="restore">
          다시 시도
        </button>
      </template>
      <h2 v-else>로그인하고 알림을 받아보세요</h2>
      <p>종목과 목표 가격을 등록하면 조건을 만족할 때 여기에 알려드려요.</p>
      <RouterLink to="/login" class="button button-primary"
        >로그인하기 <AppIcon name="ChevronRight"
      /></RouterLink>
    </section>
    <template v-else>
      <div class="inbox-tabs" role="group" aria-label="알림 메뉴">
        <button
          v-for="item in ['알림 내역', '알림 설정']"
          :key="item"
          :aria-pressed="tab === item"
          @click="tab = item"
        >
          {{ item }}
        </button>
      </div>
      <div v-if="inbox.error" class="panel row">
        <p role="alert">{{ inbox.error }}</p>
        <button
          class="button button-secondary"
          :disabled="inbox.loading || inbox.saving"
          @click="inbox.refresh()"
        >
          다시 시도
        </button>
      </div>
      <p
        role="status"
        class="feedback"
        :class="{ 'sr-only': tab === '알림 내역' }"
      >
        {{ feedback }}
      </p>
      <p
        v-if="!inbox.ready && inbox.loading"
        class="loading-status"
        role="status"
      >
        알림을 불러오고 있어요.
      </p>
      <template v-else-if="tab === '알림 내역'">
        <section v-if="inbox.items.length" class="panel inbox">
          <div class="row inbox-summary">
            <h2 tabindex="0" data-narration>
              안 읽은 알림 <span>{{ inbox.unreadCount }}개</span>
            </h2>
            <button
              class="mark-all"
              :disabled="!inbox.unreadCount || inbox.saving"
              @click="
                save(inbox.markRead(null), '모든 알림을 읽음으로 표시했어요.')
              "
            >
              <AppIcon name="Check" :size="18" />모두 읽음
            </button>
          </div>
          <ul>
            <li
              v-for="item in inbox.items"
              :key="item.id"
              :class="{ seen: item.read }"
            >
              <div class="row">
                <strong class="kind"
                  ><AppIcon :name="kinds[item.kind].icon" :size="17" />{{
                    kinds[item.kind].title
                  }}</strong
                >
                <time
                  :datetime="item.createdAt"
                  :title="fullDate.format(new Date(item.createdAt)) + ' KST'"
                  >{{ compactDate(item.createdAt) }}</time
                >
              </div>
              <p
                :tabindex="item.originalUrl ? undefined : 0"
                :data-narration="
                  item.originalUrl
                    ? undefined
                    : kinds[item.kind].title + ', ' + item.message
                "
              >
                <a
                  v-if="item.originalUrl"
                  class="headline"
                  :data-narration="
                    kinds[item.kind].title + ', ' + item.message + ', 새 창'
                  "
                  :href="item.originalUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  >{{ item.message }}<span class="sr-only"> (새 창)</span></a
                ><template v-else>{{ item.message }}</template>
              </p>
              <div class="row actions">
                <a
                  v-if="item.originalUrl"
                  :href="item.originalUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  >기사 원문 보기<span class="sr-only"> (새 창)</span
                  ><AppIcon name="ChevronRight" :size="18"
                /></a>
                <RouterLink v-else :to="kinds[item.kind].path(item.symbol)"
                  >{{
                    item.kind === 'ORDER'
                      ? '주문 내역'
                      : (findStock(item.symbol)?.name ?? item.symbol) +
                        ' ' +
                        (item.kind === 'PRICE'
                          ? '차트'
                          : kinds[item.kind].title)
                  }}
                  보기<AppIcon name="ChevronRight" :size="18"
                /></RouterLink>
                <span v-if="item.read" class="read-state"
                  ><AppIcon name="Check" :size="16" />읽음</span
                >
                <button
                  v-else
                  class="mark-one"
                  :disabled="inbox.saving"
                  :aria-label="item.message + ' 읽음 표시'"
                  @click="save(inbox.markRead(item.id), '읽음으로 표시했어요.')"
                >
                  <AppIcon name="Check" :size="16" />읽음 표시
                </button>
              </div>
            </li>
          </ul>
        </section>
        <section v-else-if="!inbox.error" class="panel empty-state">
          <ThreeDIcon kind="bell" :size="132" />
          <h2>아직 받은 알림이 없어요</h2>
          <p>
            관심 종목 뉴스와 공시, 목표 가격, 모의주문 알림을 설정해 보세요.
          </p>
          <button class="button button-primary" @click="openSettings">
            알림 설정 살펴보기 <AppIcon name="ChevronRight" />
          </button>
        </section>
      </template>
      <template v-else-if="inbox.ready">
        <div ref="alertHeading" tabindex="-1"><PushSettings /></div>
        <section class="panel" aria-labelledby="watch-news-title">
          <div class="row">
            <h2 id="watch-news-title">관심 종목 소식</h2>
            <RouterLink class="manage-stocks" to="/watchlist"
              >종목 관리 <AppIcon name="ChevronRight" :size="18" />
            </RouterLink>
          </div>
          <AlertStocks
            v-if="watchlist.watched.length"
            :codes="watchlist.watched"
            :label="differentList ? '이 기기의 관심 종목' : '관심 종목'"
          />
          <p v-else class="muted">
            관심 종목을 추가하면 새 소식을 받을 수 있어요.
          </p>
          <div v-if="differentList">
            <AlertStocks :codes="inbox.watched" label="현재 알림 대상" />
            <button
              class="button button-secondary"
              :disabled="inbox.saving"
              @click="
                save(inbox.syncWatched(), '이 기기의 관심 종목으로 변경했어요.')
              "
            >
              이 기기 목록으로 변경
            </button>
          </div>
          <p class="muted">
            뉴스나 공시 알림을 켜면 이 기기의 관심 종목이 계정에 동기화돼요.
          </p>
          <div class="setting-row">
            <strong id="news-label">뉴스 알림</strong>
            <SettingChoice
              :value="inbox.newsAlerts"
              :disabled="inbox.saving"
              labelledby="news-label"
              @change="
                save(
                  inbox.setNewsAlerts($event),
                  $event ? '뉴스 알림을 켰어요.' : '뉴스 알림을 껐어요.',
                )
              "
            />
          </div>
          <div class="setting-row">
            <strong id="disclosure-label">공시 알림</strong>
            <SettingChoice
              :value="inbox.disclosureAlerts"
              :disabled="inbox.saving"
              labelledby="disclosure-label"
              @change="
                save(
                  inbox.setDisclosureAlerts($event),
                  $event ? '공시 알림을 켰어요.' : '공시 알림을 껐어요.',
                )
              "
            />
          </div>
        </section>
        <section class="panel">
          <h2>목표 가격 알림</h2>
          <p class="muted">
            조건을 충족하면 한 번 알려드려요. 현재가로 등록하면 바로 알림이 올
            수 있어요.
          </p>
          <form @submit.prevent="addRule">
            <div class="fields">
              <AlertStockPicker
                v-model="symbol"
                :disabled="inbox.saving"
                @reselect="reselect++"
              />
              <label class="form-field"
                >목표 가격 (원)<input
                  ref="priceField"
                  v-model.trim="target"
                  :disabled="inbox.saving"
                  :aria-invalid="Boolean(invalid)"
                  :aria-describedby="invalid ? 'price-error' : undefined"
                  inputmode="numeric"
                  placeholder="숫자만 입력"
                  @input="editTarget"
              /></label>
              <label class="form-field"
                >알림 조건<select v-model="direction" :disabled="inbox.saving">
                  <option value="ABOVE">이상</option>
                  <option value="BELOW">이하</option>
                </select></label
              >
            </div>
            <p
              role="status"
              class="quote-hint"
              :class="{ 'loading-status': quoteLoading }"
            >
              {{ quoteLoading ? '현재가 조회 중' : quoteHint }}
            </p>
            <p v-if="invalid" id="price-error" role="alert" class="error-text">
              {{ invalid }}
            </p>
            <button
              class="button button-primary full-width"
              :disabled="
                inbox.saving ||
                (quoteLoading && !target) ||
                inbox.rules.length >= 20
              "
            >
              <AppIcon name="Plus" />가격 알림 등록
            </button>
          </form>
        </section>
        <section class="panel">
          <h2>등록한 가격 알림 {{ inbox.rules.length }} / 20</h2>
          <p v-if="!inbox.rules.length" class="muted">
            등록한 가격 알림이 없어요.
          </p>
          <ul v-else>
            <li v-for="rule in inbox.rules" :key="rule.id" class="row">
              <div :id="'rule-' + rule.id" tabindex="0" data-narration>
                <strong>{{
                  findStock(rule.symbol)?.name ?? rule.symbol
                }}</strong>
                <p>
                  {{ rule.target.toLocaleString('ko-KR') }}원
                  {{ rule.direction === 'ABOVE' ? '이상' : '이하' }}
                </p>
              </div>
              <button
                class="button button-secondary"
                :aria-describedby="'rule-' + rule.id"
                :disabled="inbox.saving"
                @click="
                  save(inbox.deleteRule(rule.id), '가격 알림을 삭제했어요.')
                "
              >
                삭제
              </button>
            </li>
          </ul>
        </section>
        <section class="panel">
          <h2 id="trade-alert-label">모의주문 상태 알림</h2>
          <p class="muted">
            주문 접수, 거절 또는 결과 확인이 필요한 경우 알려드려요. 체결 여부는
            주문 내역에서 확인하세요.
          </p>
          <SettingChoice
            :value="inbox.tradeAlerts"
            :disabled="inbox.saving"
            labelledby="trade-alert-label"
            @change="
              save(
                inbox.setTradeAlerts($event),
                $event ? '모의주문 알림을 켰어요.' : '모의주문 알림을 껐어요.',
              )
            "
          />
        </section>
      </template>
    </template>
  </div>
</template>
<style scoped>
.manage-stocks {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--focus);
  font-weight: 700;
}
.row,
.kind,
li a {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
}
.row {
  justify-content: space-between;
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
li {
  padding-block: 1rem;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
li p,
.panel > .muted {
  margin-block: 0.5rem;
  line-height: 1.6;
}
time,
.muted {
  color: var(--muted);
}
.kind,
li a,
.feedback {
  color: var(--focus);
  font-weight: 700;
}
li a {
  min-height: 44px;
  text-decoration: none;
}
.inbox-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-bottom: 1px solid var(--line);
  margin-bottom: 1rem;
}
.inbox-tabs button {
  min-height: 48px;
  padding: 0.55rem 0.25rem;
  font-weight: 600;
  color: var(--muted);
  border-bottom: 3px solid transparent;
}
.inbox-tabs button[aria-pressed='true'] {
  color: var(--focus);
  border-color: currentColor;
  font-weight: 800;
}
.inbox.panel {
  padding: 0 clamp(14px, 4vw, 24px);
}
.inbox-summary {
  padding-block: 0.65rem;
  gap: 0.3rem;
}
.inbox-summary h2 {
  font-size: 1.05rem;
  margin: 0;
}
.inbox-summary h2 span {
  color: var(--focus);
}
.mark-all,
.mark-one,
.read-state {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.28rem;
  min-height: 44px;
  font-size: 0.875rem;
  font-weight: 650;
  color: var(--focus);
}
.mark-all:disabled {
  background: transparent;
  border: 0;
}
.read-state,
.seen .kind,
.seen p {
  color: var(--muted);
}
.inbox li {
  padding-block: 1rem 0.6rem;
}
.inbox .kind {
  gap: 0.35rem;
  font-size: 0.875rem;
}
.inbox li:not(.seen) .kind::after {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.inbox time {
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
}
.inbox li p {
  font-size: 1rem;
  line-height: 1.5;
  font-weight: 600;
  margin: 0.5rem 0 0.25rem;
  word-break: keep-all;
}
.inbox .seen p {
  font-weight: 450;
}
.actions {
  gap: 0.25rem;
}
.actions a {
  font-size: 0.875rem;
  gap: 0.15rem;
}
.mark-one,
.read-state {
  padding-inline: 0.72rem;
  border-radius: 2rem;
}
.mark-one {
  background: var(--blue-soft);
}
.mark-one:hover,
.mark-one:focus-visible {
  box-shadow: inset 0 0 0 1px currentColor;
}
.inbox .headline {
  display: block;
  min-height: 0;
  color: inherit;
  font-weight: inherit;
}
.headline:hover,
.actions a:hover,
.mark-all:enabled:hover {
  text-decoration: underline;
}
@media (forced-colors: active) {
  .mark-one {
    border: 1px solid ButtonText;
  }
  .inbox-tabs button[aria-pressed='true'] {
    border-color: Highlight;
  }
}
.quote-hint {
  color: var(--focus);
  font-size: 0.9rem;
  font-weight: 650;
  margin-bottom: 0.85rem;
}
.fields > .form-field {
  margin: 0;
}
.fields input,
.fields select {
  min-height: 56px;
  padding-block: 10px;
}
.fields {
  margin: 1.25rem 0 0.75rem;
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
}
.form-field,
.form-field select {
  min-width: 0;
}
.feedback:empty {
  margin: 0;
}
</style>
