# 3D 자산 제작 기록

도구: 내장 image_gen. 결과: `public/assets/illustrations/imhear-3d.png` (투명 PNG).
토스의 자산·모델·사내 생성기를 사용한 결과가 아니며 ImHear용으로 새로 생성했습니다.

2×2 atlas를 CSS `background-position`으로 배치합니다. 마이크·지갑·신문·방패의 순서입니다.
자산의 원본 파일은 수정하지 않았습니다. 장식 이미지에 의미 전달을 의존하지 않습니다.

## 최종 생성 프롬프트

```text
Use case: stylized-concept. Asset type: transparent 3D UI icon sprite sheet for ImHear, a refined Korean accessible mobile investing app. Create one square 1024x1024 image containing exactly four separate premium 3D objects in a precise 2x2 grid. Each object centered in its own 512x512 quadrant, approximately 330x330, generous transparent padding, no overlaps. Top left: a freestanding elegant cobalt blue studio microphone with rounded pill capsule, satin silver perforated grille, short dark navy stem and rounded base, slight 3/4 turn. Top right: a soft cobalt blue open wallet with two silver coins and one small cobalt card. Bottom left: folded white newspaper with abstract dark blue horizontal lines (not readable text) and a small blue folded page. Bottom right: a satin blue rounded shield with a raised white check. Cohesive Korean fintech 3D illustration aesthetic: smooth bevels, soft inflated geometry, polished satin plastic, subtle brushed metal, studio key light upper left, delicate contact shadows, orthographic 3/4 angle, deep navy #14253D and cobalt #1D4ED8 with pale blue and white. Restrained luxurious useful objects, approachable but not toy-like. Actual transparent alpha background across entire canvas and between objects; no backdrop, no tiles, no floor, no labels, no typography, no logos, no sparkles, no stars, no gradients outside object surfaces. Independently readable silhouettes even at 64px.
```
