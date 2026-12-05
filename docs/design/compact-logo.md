# 컴팩트 파형·주가 로고

2026-12-05 후속 사용자 요청. 긴 가로 막대열과 아래 워드마크를 바꾸고, 짧은 심볼 옆에 `I'm Hear`를 둔다.

- 원본: `public/assets/illustrations/imhear-logo-compact-3d.png`.
- 웹용: 같은 이름의 `.webp`, 22,686바이트. 파비콘: `imhear-logo-compact-3d-64.png`.
- 내장 image_gen으로 생성한 독자 심볼이다. 첨부 토스 이미지는 입체감·간결한 가로 조합의 참고이며 해당 상표 도형을 복사하지 않았다. 파형 참고 이미지의 원본·워터마크는 제품에 넣지 않았다.
- 5개의 분리된 코발트 막대가 짧고 긴 소리 파형과 우상향 주가 흐름을 표현한다. 가로 폭과 높이가 비슷한 윤곽으로 줄였다.
- 웹 34px, 모바일 26×28px 심볼과 오른쪽 Pretendard 800 워드마크를 사용한다. 기본 화면은 검은 글자, 어두운 고대비는 밝은 글자로 읽힌다. 360px 미만에서는 심볼만 남기고 홈 링크 이름과 최소 48px 영역을 유지한다.
- 기존 생성 원본은 보존한다. `node scripts/prepare-illustrations.mjs`가 새 심볼의 투명 여백을 정리해 비율을 보존한 WebP와 파비콘을 만든다.

## 생성 프롬프트

```text
Generate an ORIGINAL compact 3D brand symbol only for ImHear, an accessible stock investing and voice assistant app. Do not reproduce the Toss logo or any existing brand mark. Synthesize a SHORT AUDIO WAVEFORM and a STOCK MARKET BAR CHART into ONE immediately recognizable coherent emblem. Exactly FIVE separated upright pill-shaped bars with softly rounded capsule ends, flush aligned to a shared horizontal centerline so their different heights evoke sound, while their heights rise overall to the right like a stock chart: heights approximately 30, 65, 45, 80, 100 percent. Keep the bars tightly grouped into a near-SQUARE compact silhouette, symbol height slightly larger than total width, NOT a long horizontal equalizer. Gentle 3D extrusion only, straight-on view with tiny right-side depth. Premium restrained fintech design, smoothly sculpted cobalt blue #1D4ED8 with subtle brighter blue highlights, deep blue shaded sides. Satin soft plastic with carefully controlled highlights, substantial simple rounded volume. No white bottom plinth or pedestal, no frame, no arrows, no circle, no rings, no container, no letters, no wordmark, no text, no watermark, no glossy glitter. One single compact standalone mark, centered on a genuinely transparent background, fills 85 percent of square canvas. Legible and recognizable as five clear separate bars at 24px. Reference intent: minimal soft 3D fintech mark + a condensed audio waveform with a rising market rhythm.
```
