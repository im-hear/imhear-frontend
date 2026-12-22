<script setup lang="ts">
import AccountLoading from '@/features/portfolio/components/AccountLoading.vue'
import { onScopeDispose, ref, shallowRef, useId, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useAuthSession } from '@/features/auth/stores/session'
import { getBalance, getHoldings } from '@/features/portfolio/api/accounts'
import { formatDecimal } from '@/features/portfolio/utils/formatDecimal'
import { AppError } from '@/lib/http'

const props = defineProps<{ accountId: string; refreshKey: number }>()
const auth = useAuthSession()
const expanded = ref(true)
const listId = useId()
const investments = shallowRef<Awaited<ReturnType<typeof readInvestments>>>()
const loading = ref(false)
let request: AbortController | undefined

async function readInvestments(token: string, id: string, signal: AbortSignal) {
  const balance = await getBalance(token, id, signal)
  signal.throwIfAborted()
  if (balance.account.accountId !== id)
    throw new AppError('PAPER_ACCOUNT_MISMATCH')
  const positions = await getHoldings(token, id, signal)
  if (positions.account.accountId !== id)
    throw new AppError('PAPER_ACCOUNT_MISMATCH')
  return { ...balance.balance, holdings: positions.holdings }
}

function clear() {
  request?.abort()
  investments.value = undefined
  loading.value = false
}

async function load() {
  clear()
  const id = props.accountId
  if (!auth.state.member || !id) return
  request = new AbortController()
  const { signal } = request
  loading.value = true
  try {
    await auth.readPrivate(
      (token) => readInvestments(token, id, signal),
      (data) => {
        if (!signal.aborted) investments.value = data
      },
    )
  } catch {
    if (!signal.aborted) investments.value = undefined
  } finally {
    if (!signal.aborted) loading.value = false
  }
}
watch([() => props.accountId, () => props.refreshKey], load, {
  immediate: true,
  flush: 'sync',
})
watch(() => auth.state.member?.id, clear, { flush: 'sync' })
onScopeDispose(clear)
</script>

<template>
  <section class="investments" aria-label="모의계좌 자산" :aria-busy="loading">
    <RouterLink to="/assets" class="account">
      <span class="wallet"><AppIcon name="Wallet" :size="18" /></span> 키움
      모의계좌 <AppIcon name="ChevronRight" :size="18" />
    </RouterLink>
    <AccountLoading v-if="loading">
      내 투자 정보를 확인하고 있어요.
    </AccountLoading>
    <p v-else-if="!investments" role="status" class="notice">
      계좌 잔고와 보유 종목을 확인하지 못했어요.
    </p>
    <template v-else>
      <dl
        class="balance"
        tabindex="0"
        :data-narration="`원화 예수금 ${formatDecimal(investments.cashBalance)}원, 총 평가금액 ${formatDecimal(investments.totalEvaluation)}원입니다.`"
      >
        <div>
          <dt>원화 예수금</dt>
          <dd>{{ formatDecimal(investments.cashBalance) }}원</dd>
        </div>
        <div>
          <dt>총 평가금액</dt>
          <dd>{{ formatDecimal(investments.totalEvaluation) }}원</dd>
        </div>
      </dl>
      <h2>
        <button
          type="button"
          :aria-controls="listId"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          내 투자 <AppIcon name="ChevronDown" :size="20" />
        </button>
      </h2>
      <div v-show="expanded" :id="listId">
        <ul v-if="investments.holdings.length">
          <li
            v-for="item in investments.holdings"
            :key="item.symbol"
            tabindex="0"
            :data-narration="`${item.name} ${formatDecimal(item.quantity)}주, 평가금액 ${formatDecimal(item.evaluationAmount)}원입니다.`"
          >
            <div>
              <strong>{{ item.name }}</strong>
              <span
                >{{ item.symbol }} · {{ formatDecimal(item.quantity) }}주</span
              >
            </div>
            <div class="amount">
              <strong>{{ formatDecimal(item.evaluationAmount) }}원</strong>
              <span>평가금액</span>
            </div>
          </li>
        </ul>
        <div
          v-else
          class="empty"
          tabindex="0"
          data-narration="보유 중인 종목이 없어요."
        >
          <div class="empty-icon">
            <AppIcon name="ChartNoAxesCombined" :size="26" />
          </div>
          보유 중인 종목이 없어요.
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.investments {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
  line-height: 1.45;
}
.investments :is(h2, dl, dd, ul, p) {
  margin: 0;
}
.account,
button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 48px;
  font-size: 1.0625rem;
  font-weight: 700;
}
.wallet {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  color: var(--brand);
  background: var(--blue-soft);
  margin-right: 4px;
}
.account {
  color: var(--ink);
  text-decoration: none;
}
.account:hover {
  text-decoration: underline;
}
.balance,
.notice {
  border-radius: 10px;
  overflow: hidden;
  background: color-mix(in srgb, var(--ink) 5%, var(--canvas));
}
.balance {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  margin-bottom: 8px;
}
.balance div {
  padding: 10px 14px;
}
.balance div:first-child {
  background: color-mix(in srgb, var(--ink) 4%, transparent);
}
.balance div + div {
  border-inline-start: 1px solid var(--line);
}
.notice {
  text-align: center;
  padding: 12px;
}
dt,
li span,
.notice,
.empty {
  font-size: 0.9375rem;
  color: var(--muted);
}
dd {
  padding-top: 4px;
  font-size: 1.025rem;
  font-weight: 700;
}
button {
  width: 100%;
  justify-content: space-between;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 1rem;
  font-weight: 650;
}
button[aria-expanded='false'] :deep(svg) {
  transform: rotate(-90deg);
}
ul {
  list-style: none;
  padding: 0;
}
li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-block: 12px;
}
li + li {
  border-top: 1px solid var(--line);
}
li span {
  display: block;
}
.amount {
  text-align: right;
  margin-left: auto;
}
.empty {
  display: grid;
  justify-items: center;
  gap: 10px;
  align-content: center;
  min-height: clamp(180px, 30vh, 264px);
  padding-bottom: 18px;
}
.empty-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  color: var(--control-line);
}
</style>
