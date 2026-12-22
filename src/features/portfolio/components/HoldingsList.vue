<script setup lang="ts">
import type { Holding } from '@/features/portfolio/api/accounts'
import { formatDecimal } from '@/features/portfolio/utils/formatDecimal'

defineProps<{ holdings: Holding[] }>()
const emptyMessage = '보유한 종목이 없어요'

function direction(value: string) {
  if (!/[1-9]/.test(value)) return 'flat'
  return value.startsWith('-') ? 'down' : 'up'
}
function signed(value: string) {
  const formatted = formatDecimal(value)
  return direction(value) === 'up' && !formatted.startsWith('+')
    ? '+' + formatted
    : formatted
}
</script>

<template>
  <p v-if="!holdings.length" class="empty-holdings" tabindex="0" data-narration>
    {{ emptyMessage }}
  </p>
  <ul v-else class="holdings" role="list">
    <li v-for="item in holdings" :key="item.symbol">
      <h3>
        {{ item.name }} <span>{{ item.symbol }}</span>
      </h3>
      <dl
        tabindex="0"
        :data-narration="`${item.name} ${formatDecimal(item.quantity)}주 보유, 매매 가능 ${formatDecimal(item.orderableQuantity)}주. 평가금액 ${formatDecimal(item.evaluationAmount)}원, 평가손익 ${signed(item.profitLoss)}원, 수익률 ${signed(item.profitLossRate)}퍼센트. 평균 매입가 ${formatDecimal(item.averagePurchasePrice)}원, 현재가 ${formatDecimal(item.currentPrice)}원.`"
      >
        <div class="valuation">
          <dt>평가금액</dt>
          <dd>{{ formatDecimal(item.evaluationAmount) }}원</dd>
        </div>
        <div>
          <dt>평가손익</dt>
          <dd :class="'price-' + direction(item.profitLoss)">
            {{ signed(item.profitLoss) }}원
          </dd>
        </div>
        <div>
          <dt>수익률</dt>
          <dd :class="'price-' + direction(item.profitLossRate)">
            {{ signed(item.profitLossRate) }}%
          </dd>
        </div>
        <div>
          <dt>보유 수량</dt>
          <dd>{{ formatDecimal(item.quantity) }}주</dd>
        </div>
        <div>
          <dt>매매 가능 수량</dt>
          <dd>{{ formatDecimal(item.orderableQuantity) }}주</dd>
        </div>
        <div>
          <dt>평균 매입가</dt>
          <dd>{{ formatDecimal(item.averagePurchasePrice) }}원</dd>
        </div>
        <div>
          <dt>현재가</dt>
          <dd>{{ formatDecimal(item.currentPrice) }}원</dd>
        </div>
      </dl>
      <RouterLink
        class="text-button holding-news"
        :to="{ path: '/news', query: { symbol: item.symbol, type: 'news' } }"
        :aria-label="item.name + ' 뉴스·공시 보기'"
        >뉴스·공시 보기</RouterLink
      >
    </li>
  </ul>
</template>

<style scoped>
.holding-news {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  margin-top: 8px;
  color: var(--focus);
}
.empty-holdings {
  text-align: center;
  padding: 2rem 0;
}
.holdings {
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
li {
  padding-block: 1.25rem;
  border-top: 1px solid var(--line);
}
li:last-child {
  padding-bottom: 0;
}
h3 {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 1.25rem;
  font-weight: 750;
}
dt,
h3 span,
.empty-holdings {
  color: var(--muted);
}
dt,
h3 span {
  font-size: 1rem;
  font-weight: 500;
}
dl {
  margin-top: 0.75rem;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  gap: 0.875rem;
}
dd {
  font-weight: 650;
}
.valuation {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  background: var(--soft);
  border-radius: 0.75rem;
  padding: 0.75rem 1rem;
}
.valuation dd {
  font-size: 1.25rem;
}
</style>
