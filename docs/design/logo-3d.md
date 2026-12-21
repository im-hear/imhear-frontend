# ImHear 3D 로고

이 문서는 이전 5개 핀 형태의 제작 기록이다. 현재 사용안은 [분리된 막대형](logo-market-bars-3d.md)이다.

제작일: 2026-12-05. 내장 image_gen으로 독자 생성했다.

첨부한 블루 입체 로고에서 매끈한 재질·조명·깊이감을 참고하고, ImHear의 소리 파형을 다섯 개의 세로 핀으로 표현했다.
상단은 3D 심벌과 기존 텍스트 워드마크를 조합한다. 에이전트 답변의 브랜드 표시와 브라우저 탭에도 같은 심벌을 사용한다.
링크 이름과 브랜드 텍스트가 의미를 전달하며 중복 이미지 낭독은 하지 않는다.

## 저장 위치

- 생성 원본: `public/assets/illustrations/imhear-logo-3d.png`
- 화면용: `public/assets/illustrations/imhear-logo-3d.webp` (384px, 투명)
- 탭 아이콘: `public/assets/illustrations/imhear-logo-3d-64.png` (64px, 투명)
- 컴포넌트: `src/components/common/BrandMark.vue`

`node scripts/prepare-illustrations.mjs`로 화면용 이미지와 탭 아이콘을 출력한다. 생성 PNG는 변경하지 않는다.
이전 `public/favicon.svg`는 보존하며, 현재 HTML은 새 PNG 탭 아이콘을 가리킨다.

## 검증

화면용 WebP는 17,624바이트다. 실제 브라우저에서 384px 디코딩과 탭 아이콘 HTTP 200,
모바일·데스크톱 상단 배치를 확인했다. 단위 테스트 24개·브라우저 테스트 20개,
lint·format·vue-tsc·Vite build가 통과했다. 기존 세 테마 접근성·확대 검사도 통과했다.
상단은 이름 있는 홈 링크와 텍스트 워드마크를 유지한다.

공개 자산은 `BASE_URL`을 사용한 URL 바인딩으로 제공한다. Windows 테스트에서 정적 이미지 경로가
소스 모듈 import로 변환되던 오류를 이 경계에서 수정했다.
캡처는 git에서 제외된 `test-results/screenshots/logo-header-mobile.png`와 `logo-header-desktop.png`에 있다.
이번 변경으로 Docker 이미지를 재빌드하지 않았다.

## 생성 프롬프트

```text
Use case: logo-brand. Asset type: original 3D brand symbol for ImHear, an accessible Korean investing app built around listening to financial information. Reference direction is polished Korean fintech 3D identity: minimal sculptural silhouette, smooth blue resin, flowing surface highlights and subtle perspective. Create a NEW ImHear sound-wave symbol, not the reference's two overlapping folded shells. Subject: exactly five upright sculpted capsule-shaped blue fins in one compact symmetric equalizer rhythm. Heights from left to right: short, medium, tall, medium, short. All fins vertically centered on the same horizontal axis (not aligned along the bottom). Slightly organic softened front faces and generous round ends, narrow clean negative space between fins, visible smooth extrusion depth and a very gentle common three-quarter turn. The overall outline forms a listening pulse, compact and immediately legible at 32 pixels. Treat the five fins as one disciplined brand mark, not five unrelated product icons. Cobalt #1D4ED8 body with controlled bright azure edge highlights, deeper navy blue side faces. Solid glossy satin resin, no glass or transparency inside object, no metallic frame. Balanced studio key light upper left, premium crisp soft shading, no harsh chrome reflections. Isolated centered symbol filling 86 percent of the square canvas, all parts fully visible. Genuine transparent alpha background throughout the negative space, no backdrop, no app icon tile, no badge, no floor or drop shadow outside the object. No typography or letters, no logos from other brands, no waveform lines, no stars, no sparkles, no microphones, no robot, no extra shapes. Keep the model simple and useful as an application header logo.
```
