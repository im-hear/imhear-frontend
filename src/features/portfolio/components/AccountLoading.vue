<template>
  <div class="account-loading" role="status" data-loading>
    <slot />
    <div class="preview" aria-hidden="true">
      <span></span><span></span><span></span><span></span>
    </div>
  </div>
</template>

<style scoped>
.account-loading {
  padding-block: 1rem;
  color: var(--muted);
  line-height: 1.5;
  text-align: start;
}
.preview {
  display: grid;
  grid-template-columns: 34% 42%;
  justify-content: space-between;
  gap: 0.85rem;
  margin-top: 1rem;
}
.preview span {
  position: relative;
  overflow: hidden;
  height: 0.85em;
  border-radius: 1em;
  background: #dce6fa;
}
.preview span:nth-child(3) {
  width: 78%;
}
.preview span:nth-child(4) {
  width: 70%;
  justify-self: end;
}
@media (prefers-reduced-motion: no-preference) {
  .preview span::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      105deg,
      transparent 15%,
      #ffffffcf,
      transparent 85%
    );
    animation: shimmer 1.45s ease-in-out infinite;
  }
}
@keyframes shimmer {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(100%);
  }
}
</style>
