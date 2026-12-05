# 분리된 주식 막대 차트·파형 로고

제작일: 2026-12-05. 사용자 후속 요청에 따라 내장 image_gen으로 새로 생성했다.

기존 소리 파형의 분리된 막대와 둥근 끝을 유지하고, 높낮이는 주식 막대 차트처럼 상승·하락하도록 구성한다.
막대는 같은 바닥선을 기준으로 정렬한다. 연속 리본 대신 각 막대 사이에 투명한 여백을 둔다.
코발트 블루 입체 재질과 기존 워드마크, 홈 링크 이름·중복 낭독 방지는 유지한다.

## 저장 위치

- 원본: `public/assets/illustrations/imhear-logo-market-bars-3d.png`
- 화면: `public/assets/illustrations/imhear-logo-market-bars-3d.webp`
- 탭: `public/assets/illustrations/imhear-logo-market-bars-3d-64.png`

화면용 384px WebP와 64px PNG는 `node scripts/prepare-illustrations.mjs`로 출력한다.
이전 로고와 생성 원본은 보존한다.

## 검증

화면용 WebP는 17,494바이트다. 단위 테스트 24개와 lint·format·vue-tsc·Vite build를 통과했다.
실제 Edge에서 이미지 384px 디코딩, 탭 아이콘 HTTP 200, 320/390/1440px 가로 넘침 없음을 확인했다.
390px 상단 캡처는 git에서 제외한 `test-results/screenshots/logo-market-bars-header.png`에 있다.
이번 시각 자산 변경에서는 전체 브라우저 회귀와 Docker 재빌드를 다시 실행하지 않았다.

## 생성 프롬프트

```text
Use case: logo-brand. Asset type: original 3D brand symbol for ImHear, an accessible Korean investing app that combines stock charts and sound. Primary request: a SEPARATED BAR CHART with the rhythm of an audio waveform. Exactly SIX separate upright thick capsule-shaped blue bars, all with flat/common bottom alignment along one invisible baseline, each separated by a generous clean transparent gap. Their heights from left to right should be approximately 30%, 56%, 43%, 78%, 61%, 100%: an unmistakable fluctuating stock-price progression with rises AND pullbacks, rather than a symmetric equalizer. Bars must be visually separate, NOT joined, no connecting line or ribbon. Preserve the familiar sound-wave identity through smooth rounded pill ends and the rhythmic spacing. Each bar is a solid sculpted physical object with a softly rounded rectangular front and shallow visible extrusion depth. The six bars share one gentle three-quarter perspective, clean precision and a cohesive silhouette. A sophisticated minimal Korean fintech 3D brand identity: cobalt #1D4ED8 front faces, bright azure highlights from the upper left, deep navy side faces, smooth polished satin resin. Very restrained highlights, no chrome, no glass, no toy style. Single centered compact brand composition, occupies 88% width and 75% height of a square canvas, all six bars completely visible, immediately legible as separated columns at 32px. Actual transparent alpha background and transparent gaps; no floor, no backdrop, no app-icon tile, no shadow outside the shapes. No axes, no gridlines, no arrowheads, no continuous waveform or graph line, no coins, no currency signs, no numbers, no words, no stars, no sparkles, no microphone, no robot, no badges. Do not copy another company's logo. The result should simultaneously read as a little stock bar chart and a sound equalizer.
```
