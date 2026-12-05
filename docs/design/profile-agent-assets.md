# 프로필·투자 에이전트 3D 자산

제작일: 2026-12-05. 내장 image_gen으로 각각 새로 생성한 투명 PNG다.
기존 atlas는 보존했다. 원본 브랜드 자산이나 실제 인물의 사진을 사용하지 않았다.

화면에서는 동일 이름의 `.webp` 파생본을 사용한다. `node scripts/prepare-illustrations.mjs`는
PNG 원본을 변경하지 않고 384×384px·품질 0.9·투명도를 유지한 WebP를 만든다.
로컬 Playwright 브라우저를 사용하며 이미지 생성 도구를 다시 호출하지 않는다.
에이전트 18,444바이트, 프로필 17,788바이트, 알림 16,160바이트다.

| 자산     | 저장 위치                                                  | 배치                                    |
| -------- | ---------------------------------------------------------- | --------------------------------------- |
| 에이전트 | `public/assets/illustrations/imhear-agent-3d.png`          | 홈 진입 카드, 대화 시작, 중앙 탐색 진입 |
| 프로필   | `public/assets/illustrations/imhear-profile-avatar-3d.png` | 로그인 전 프로필 상단                   |
| 알림     | `public/assets/illustrations/imhear-bell-3d.png`           | 알림 내역 빈 상태                       |

제목과 링크 이름이 의미를 전달하고 이미지 자체는 `aria-hidden`으로 숨긴다. 음성 인식 모달에는 기존 마이크를 유지한다.

프로필은 같은 날 사용자 피드백에 따라 얼굴·목·어깨가 명확한 아바타로 교체했다. 기존 받침형 자산은 보존했다. 새 WebP는 22,094바이트다. 새 로고와 프로필의 생성 프롬프트·적용 범위는 [교체 기록](brand-profile-refresh.md)에 남겼다.

## 공통 프롬프트

```text
Use case: stylized-concept. Asset type: original 3D UI illustration for ImHear, a Korean accessible mobile investing service. One single isolated object, centered and fully visible, fills approximately 78% of a square canvas. Refined premium fintech product illustration, orthographic three-quarter perspective, generous transparent padding. Cohesive palette cobalt #1D4ED8, deep navy #14253D, porcelain white, satin brushed silver. Smooth restrained bevels, softly rounded physical geometry, polished satin polymer with subtle realistic metal accents. Studio key light from upper left, restrained natural highlights, delicate contact shadow immediately beneath object. Actual transparent alpha background; no backdrop, no card, no floor, no text, no logos, no stars, no sparkles, no decorative particles. Recognizable silhouette at small sizes, no busy detail.
```

## agent

공통 프롬프트에 다음 Subject를 이어 붙여 생성했다.

```text
Subject: a sophisticated compact AI investment agent character represented by a small rounded porcelain-white desktop assistant pod. A wide glossy cobalt visor with two quiet white oval indicator eyes, navy lower chassis, satin silver side earpieces with a tiny dark microphone boom. Upright with a gentle three-quarter turn, calm and capable rather than cartoonish. No arms, no legs, no antenna, no waving, no floating accessories, no microphone stand. A single coherent attractive physical object. This is the agent identity illustration; distinguish it from a standalone recording microphone.
```

## profile

공통 프롬프트에 다음 Subject를 이어 붙여 생성했다.

```text
Subject: a beautifully sculpted neutral personal profile avatar bust with one round satin porcelain-white head and broad rounded cobalt blue shoulder form on a shallow navy circular plinth. Three-dimensional sculptural account symbol, abstract and inclusive, no face, no hair, no gender or person identity, no badge or checkmark. A single coherent premium object with gentle silver rim accents on the small base.
```

## bell

공통 프롬프트에 다음 Subject를 이어 붙여 생성했다.

```text
Subject: an elegant cobalt blue notification bell with a soft satin silver cap, a dark navy hanging clapper, and a smooth white circular inset detail. Slight three-quarter tilt as an attractive tangible product object, no ringing lines or extra badges. A single coherent premium object.
```
