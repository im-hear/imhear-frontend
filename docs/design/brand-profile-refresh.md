# 로고·프로필 이미지 교체

2026-12-05 사용자 요청. 내장 image_gen 사용, 투명 PNG 원본과 압축 WebP를 모두 저장했다. 기존 이미지도 보존한다.

로고의 최신 적용은 [가로 조합·컴팩트 심볼](compact-logo.md)이다. 앞선 세로 워드마크는 변경 이력으로 보존한다.

- 프로필: 모자처럼 보이던 받침형 조형물을 얼굴·목·어깨가 있는 코발트 블루 3D 아바타로 교체. `public/assets/illustrations/imhear-profile-avatar-3d.{png,webp}`. 렌더링 WebP 22,094바이트.
- 로고: 기존 6개 분리 막대의 시세·소리 파형 심볼 아래 정확한 표기 `I'm Hear`를 검은색 둥근 글자로 결합. `public/assets/illustrations/imhear-logo-wordmark-3d.{png,webp}`. 렌더링 WebP 20,056바이트. 이미지에 글자가 포함되므로 별도 폰트 다운로드는 없다.
- 상단 홈 링크는 새 세로 조합을 쓰며 접근성 이름 `ImHear 홈`을 유지한다. 어두운 고대비에서는 흰 바탕으로 검은 워드마크를 보존한다. 에이전트 답변의 작은 심볼과 파비콘은 기존 심볼을 유지한다.
- `node scripts/prepare-illustrations.mjs`: 로고 조합만 투명 여백을 정리한 뒤 비율을 보존해 압축한다. 다른 원본은 변경하지 않는다.

## 프로필 생성 프롬프트

```text
Create a single premium 3D profile avatar illustration asset for ImHear, an accessible Korean stock investing practice app. Stylized-concept, polished soft 3D fintech UI illustration. A clearly recognizable front-facing human portrait bust: rounded ivory head with a very subtle friendly face (two navy eyes, minimal small smile), short sculpted deep navy hair on top, visibly distinct narrow neck, broad sloping shoulders and upper chest wearing a cobalt blue #1D4ED8 crewneck shirt. Head upright, shoulders wide enough that it reads immediately as a PERSON, not a hat, bell, pawn or chess piece. No pedestal, no black base, no disc, no badge, no ring, no hat, no accessories, no text. Restrained elegant ceramic / soft satin materials, gentle studio highlights from upper left, slight dimensional turn, clean silhouette recognizable at 80px. Isolated centered object filling 80 percent of square frame with generous unclipped margins. Real transparent background. Main colors cobalt blue #1D4ED8, deep navy #14253D and warm ivory. One avatar only.
```

## 로고 편집 프롬프트

입력은 기존 `imhear-logo-market-bars-3d.png` 한 장이다.

```text
Edit the provided ImHear logo asset into a complete simple stacked brand logo. Preserve the same existing six separate rounded 3D cobalt blue stock chart / audio waveform bars, same staggered heights and ascending overall silhouette, glossy rounded blue material. Add the exact brand text "I'm Hear" centered DIRECTLY BELOW the bars, integrated in the same image. Exact apostrophe and space, title case I H, no other text. Wordmark must be solid black #000000, friendly professionally drawn rounded sans serif letterforms, softly rounded terminals, medium-bold, highly legible, no childish bubble letters, no outline, no blue letters. Make a tight balanced stacked lockup: blue bars upper two-thirds, a small clean vertical gap, black text lower third. Text width slightly wider than the bars for legibility at app navbar size. Transparent background, no plate, no extra shapes, no shadow behind the wordmark. Maintain all six separate bars, no extra bar. The result is a premium accessible fintech logo, concise and rounded.
```
