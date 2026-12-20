# 모드 선택 화면과 3D 이미지

이슈: [#26](https://github.com/im-hear/imhear-frontend/issues/26). 기존 로고와 색상 체계를 유지하고 랜딩에서 큰 글씨·음성 모드를 동등한 두 카드로 선택한다. 320px부터 데스크톱까지 한 행을 유지하되 글자 확대 때 내용은 줄바꿈한다.

제목은 ‘어떤 화면으로 시작할까요?’, 설명은 ‘글자와 숫자를 크게 봐요’, ‘화면과 시세를 소리로 들어요’로 한정한다. 기기별 조작 안내는 도움말에서 제공한다. 도움말에는 핵심 조작과 듣기·중지·확인만 둔다. 최초 음성 모드 선택 안내, 다시 듣기, 중지, 화면읽기 중복 방지와 기본 키보드 탐색은 유지한다. 상세 낭독 설정은 보기 설정에서 바꾸고 앱 보조 탐색은 제공하지 않는다.

## 자산

내장 image_gen으로 ImHear용 새 이미지를 생성했다. 토스 원본 자산을 복제하거나 사내 생성기를 사용한 결과가 아니다. 처음 생성한 파란 귀는 사용하지 않고, 사용자 요청에 따라 자연스러운 살색 귀를 다시 생성했다.

| 용도    | 원본 PNG                                             | 화면용 투명 PNG                                          |
| ------- | ---------------------------------------------------- | -------------------------------------------------------- |
| 큰 글씨 | `public/assets/illustrations/mode-large-type-3d.png` | `public/assets/illustrations/mode-large-type-3d-384.png` |
| 음성    | `public/assets/illustrations/mode-voice-ear-3d.png`  | `public/assets/illustrations/mode-voice-ear-3d-384.png`  |

화면용 파일은 원본을 비율 유지·알파 유지하여 384px로 리샘플링했다. 텍스트 라벨이 의미를 전달하므로 이미지는 빈 alt로 중복 낭독을 막는다. 원본 대용량 PNG는 precache하지 않고 화면용 파일만 오프라인에 제공한다.

## 생성 프롬프트

큰 글씨 이미지 — 생성 요청 요약:

```text
Create a premium 3D illustration for the large-text mode of ImHear, an accessible Korean investing app. Exactly two freestanding Hangul glyphs, a small ‘가’ on the left and a larger ‘가’ on the right. Correct readable Korean glyphs, rounded softly beveled solid cobalt blue #1D4ED8, subtle navy shading, satin plastic, restrained Korean fintech icon aesthetic, soft studio lighting, orthographic slight three-quarter perspective. No other letters, labels, tiles, backdrop, floor, sparkles or logos. Both glyphs fully visible, balanced centered composition, generous transparent padding. True transparent alpha background. Match a calm polished financial product, readable at small icon sizes.
```

음성 이미지 — 최종 살색 지정:

```text
Use case: stylized-concept. Asset type: transparent 3D illustration for ImHear Korean accessible investing app voice-mode selection card. Primary request: ONE friendly simplified human EAR icon in NATURAL WARM LIGHT PEACH / APRICOT SKIN COLOR, recognizable outer ear and inner curves, no face or head. User explicitly requires skin color, NOT BLUE. Rounded sculptural premium 3D ear, near-frontal slight three-quarter view, smooth flowing contours, abstract and polished rather than anatomically realistic. Soft warm peach main surface, slightly lighter warm highlights and gentle rose-peach recessed inner shading. Calm satin polymer material, soft studio illumination upper left. Compact composition centered in square canvas with generous clean outer padding. No sound-wave decorations, no tiles, no badges, no hearing aid, no additional objects, no text, no watermark. Actual transparent background with alpha, no colored backdrop, no heavy cast shadow. Refined rounded 3D financial-app illustration language.
```

실제 증권앱의 흐름을 목표로 하되, 계좌·주문에는 모의계좌/미연결 표시를 유지하고 샘플 시세·뉴스는 예시로 표시한다. 기존 금융 API 출처 계약은 바꾸지 않는다.
