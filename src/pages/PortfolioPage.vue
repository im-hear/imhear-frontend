<script setup lang="ts">
import ThreeDIcon from '../components/ThreeDIcon.vue'
import StockList from '../components/StockList.vue'
import AppIcon from '../components/AppIcon.vue'
import { stocks } from '../domain/market'
</script>
<template>
  <div class="page page-enter">
    <div class="page-heading">
      <h1>내 모의자산</h1>
      <p>나의 투자 연습을 한눈에 살펴보세요.</p>
    </div>
    <section class="panel account-panel">
      <div class="section-heading">
        <h2>총 모의자산</h2>
        <span class="badge">예시</span>
      </div>
      <ThreeDIcon class="account-art" kind="wallet" :size="104" />
      <p class="account-balance numeric">1,000,000<span>원</span></p>
      <div
        class="allocation-bar"
        role="img"
        aria-label="예시 자산 비중: 모의 현금 92.77%, 보유 주식 7.23%"
      >
        <span />
      </div>
      <dl class="detail-list">
        <div>
          <dt><i class="legend-dot cash-dot" />모의 현금 · 92.77%</dt>
          <dd>927,700원</dd>
        </div>
        <div>
          <dt><i class="legend-dot" />보유 주식 · 7.23%</dt>
          <dd>72,300원</dd>
        </div>
      </dl>
      <p class="fine-print">초기 모의자금 정책이 아닌 디자인용 예시예요.</p>
    </section>
    <section class="panel">
      <div class="section-heading">
        <h2>보유 종목</h2>
        <span class="section-caption">예시 1종목</span>
      </div>
      <StockList :items="stocks.slice(0, 1)" />
      <dl class="detail-list">
        <div>
          <dt>삼성전자 보유 수량</dt>
          <dd>1주</dd>
        </div>
        <div>
          <dt>평가 기준</dt>
          <dd>12월 1일 10:30 KST</dd>
        </div>
      </dl>
    </section>
    <RouterLink class="setting-link panel" to="/orders"
      >주문·체결 내역 <AppIcon name="ChevronRight"
    /></RouterLink>
    <section class="quiet-note">
      <AppIcon name="ShieldCheck" />
      <p>
        서버에 연결하기 전에는 예시 잔고가 변경되지 않아요. 모의자금 재설정
        정책은 준비 중이에요.
      </p>
    </section>
  </div>
</template>
