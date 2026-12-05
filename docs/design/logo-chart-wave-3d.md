# 주가 차트·소리 파형 결합 로고

이 문서는 이전 연속 리본형의 제작 기록이다. 현재 사용안은 [분리된 막대형](logo-market-bars-3d.md)이다.

제작일: 2026-12-05. 사용자 후속 요청에 따라 내장 image_gen으로 새로 생성했다.

주가의 상승·하락과 소리 파형의 봉우리·골을 하나의 연속된 코발트 리본으로 표현했다.
다섯 개 핀으로 된 이전 로고는 보존하고 현재 상단·답변 브랜드 표시·탭 아이콘은 이 결합형을 사용한다.
워드마크와 이름 있는 홈 링크, 이미지 중복 낭독 방지는 기존대로 유지한다.

## 저장 위치

- 원본: `public/assets/illustrations/imhear-logo-chart-wave-3d.png`
- 화면: `public/assets/illustrations/imhear-logo-chart-wave-3d.webp`
- 탭: `public/assets/illustrations/imhear-logo-chart-wave-3d-64.png`

화면용 384px WebP와 64px PNG는 `node scripts/prepare-illustrations.mjs`로 출력한다.
기존 자산과 새 원본 PNG를 변경하지 않는다.

## 검증

화면용 WebP는 14,324바이트다. 단위 테스트 24개와 lint·format·vue-tsc·Vite build를 통과했다.
실제 Edge에서 이미지 384px 디코딩, 탭 아이콘 HTTP 200, 320/390/1440px 가로 넘침 없음을 확인했다.
390px 상단 캡처는 git에서 제외한 `test-results/screenshots/logo-chart-wave-header.png`에 있다.
이 자산 교체에서는 전체 브라우저 회귀를 다시 실행하지 않았다. Docker 이미지는 재빌드하지 않았다.

## 생성 프롬프트

```text
Use case: logo-brand. Asset type: original sculptural 3D brand symbol for ImHear, a Korean accessible investing app that lets people hear stock charts. Primary request: visibly fuse a financial price chart and an audio waveform into ONE refined logo, not two separate icons. Design one continuous cobalt-blue sculpted ribbon tracing a small stock-price zigzag from left to right; the same path smoothly becomes a pair of audio-wave peaks and troughs in the middle. Begin low on the left, modest rise and dip, a distinctive tall rounded audio peak around the center, one smaller wave dip, then finish higher at the right. The overall silhouette should read as both a stock trend chart and a sound wave at a glance. Use a restrained non-monotonic shape (real rises AND falls), only 5 to 7 broad directional changes. The line is a thick solid physical ribbon with rounded pill-like ends and softened precise corners. Give it shallow extrusion and a gentle three-quarter angle, front surface cobalt #1D4ED8, azure studio highlights upper left and deep navy side faces. Polished smooth satin resin, restrained premium Korean fintech 3D identity, calm and elegant, no cartoon toy. Main silhouette remains front-facing and immediately legible at 32px. One isolated coherent object, centered filling approximately 86% width and 70% height of a square canvas, fully visible. Actual transparent alpha background in all negative space, no backdrop, no floor, no shadows outside the object, no tile or badge. No arrows or arrowheads, no guaranteed-growth imagery, no dollar signs, no text, no numbers, no candles, no separate equalizer bars, no axes or gridlines, no stars, no sparkles, no microphones, no robot. Do not copy any existing company's logo. The financial chart and sound waveform must share the same continuous material and silhouette.
```
