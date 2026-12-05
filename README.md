# imhear-frontend

Vue 3·TypeScript·Vite·Tailwind CSS 기반 모바일 금융 UI입니다.
Figma의 랜딩·보기 설정·홈·검색·관심·종목 상세·주문 확인·자산·뉴스·알림·에이전트 화면을 구현합니다.
현재는 **예시 데이터 미리보기**이며 실제 로그인·KIS·AI·주문·체결 서버는 연결되지 않았습니다.
[디자인 기준](DESIGN.md)과 [구현 계획/검증 범위](docs/superpowers/plans/2026-12-04-mobile-ui.md)를 참고하세요.

## 준비와 실행

Node.js 26.13.1 LTS와 npm 11을 사용합니다. `.node-version`과 `.nvmrc`에 버전을 기록했습니다.
기존 fnm을 사용하는 경우 `fnm install 26.13.1` 후 `fnm use 26.13.1`로 선택할 수 있습니다.

```powershell
npm ci
npm run dev
```

http://127.0.0.1:5173 에 접속합니다. 백엔드와 외부 계정 없이 실행됩니다.
`.env.example`은 템플릿이며, Vite의 `VITE_*` 변수는 브라우저에 공개되므로 비밀값을 넣지 않습니다.

## 검사와 빌드

```powershell
npm run lint
npm run format:check
npm test
npm run build
npm run preview
```

`build`에는 타입 검사가 포함됩니다. `npm run typecheck`로 별도 실행할 수 있습니다.
Vitest는 설정 복구·모드 독립성·금액 정밀도·수량 검증·시세 상태별 낭독·도구 중지를 검사합니다.
서식 수정은 `npm run format`을 사용합니다.

```powershell
# Windows에서는 설치된 Microsoft Edge를 격리 프로필로 사용합니다.
npm run test:e2e
# Linux/CI에서는 Chromium이 필요합니다.
npx playwright install --with-deps chromium
```

Playwright는 별도 개발 서버를 띄우며 모바일 탐색·모달·확대·세 테마 axe 검사를 수행합니다.
자동 검사와 데스크톱 에뮬레이션은 실제 iOS VoiceOver/Android TalkBack 검증을 대체하지 않습니다.

## 화면과 연결 범위

- `/` 시작, `/setup` 초기 보기 설정, `/home` 홈.
- `/search`, `/watchlist`, `/stocks/005930`, `/assets`, `/orders`, `/order/005930?side=buy`.
- `/news`, `/notifications`, `/settings`, `/profile`, `/login`, `/signup`, `/recover`, `/agent`.
- 상단 프로필 아이콘은 `/profile`로 연결됩니다. 로그인 전 상태에서 로그인·회원가입, 자산·관심·주문 내역, 현재 보기 설정 요약·알림을 제공합니다. 실제 사용자나 로그인 완료 상태를 만들어 표시하지 않습니다.
- 투자 에이전트(`/agent`)의 글자나 빈 곳을 빠르게 세 번 터치하거나 **음성 대화** 버튼을 누르면 중앙 마이크 모달에서 인식을 시작합니다. 인식 종료 시 확정된 질문을 한 번 자동 전송하여 기존 예시 도구 흐름을 조회합니다. 실제 AI·검색 서버 연결은 후속 작업입니다.
- `/agent?voice=1`로 바로 진입하면 모달의 **말하기 시작** 버튼으로 시작합니다. 브라우저 지원·마이크 권한이 필요하며, 미지원·권한 거절 시 직접 입력으로 검색할 수 있습니다. 중지·닫기·빈 결과·오류는 자동 전송하지 않습니다.
- 입력창·버튼·링크 조작, 드래그·스크롤·다중 터치는 호출에 포함하지 않습니다. 보기 설정에서 세 번 터치 호출만 독립적으로 끌 수 있고, 키보드·화면 읽기 기능에는 **음성 대화** 버튼 대안을 제공합니다. 기본 제스처를 취소하지 않습니다.
- 터치 간격 600ms 이내, 누름 350ms 이내, 이동 16px 이내, 연속 위치 72px 이내는 실기기 검수를 위한 임시 상호작용 기본값입니다(`src/composables/tripleTap.ts`). 화면 읽기 기능 사용 시 실제 제스처 전달 여부는 별도 검수가 필요합니다.
- 종목 상세의 `?state=loading|stale|error|unavailable`은 미리보기 상태 검수용입니다. 시각은 고정된 예시 기준이며 현재 시각으로 위장하지 않습니다.
- 1일 차트는 합성 OHLCV입니다. 1주·3개월은 연결 준비 상태이며 없는 이력을 생성하지 않습니다.
- 관심 목록과 보기 설정만 로컬에 보존합니다. 인증 정보·채팅·음성 원문은 저장하지 않습니다.
- 모의주문은 초안/확인까지만 제공합니다. 서버 승인 전 체결 완료나 잔고 변경은 표시하지 않습니다.
- 에이전트는 예시 도구 흐름이며 실제 LLM/도구 호출이 아닙니다. 중지·연결 실패·주문 승인 필요 상태를 표시합니다.

`src/domain`의 타입/예시 자료와 `src/composables`의 상태·음성 제어를 화면과 분리했습니다.
후속 서버 연동은 Spring API의 인증·시세 상태·원천 asOf·초안/멱등성 계약 확정 후 adapter를 연결해야 합니다.
브라우저에서 KIS·거래 DB·비밀 키를 직접 사용하지 않습니다.

Pretendard Variable과 라이선스는 `public/assets/fonts`, 독자 생성 3D 자산과 프롬프트는
`public/assets/illustrations`와 [자산 제작 기록](docs/design/3d-assets.md)에 있습니다.

## Docker

```powershell
docker compose up --build -d
docker compose down
```

Docker Desktop이 필요합니다. 포트 5173에서 정적 빌드 결과를 확인합니다.
Nginx는 SPA 경로 새로고침을 지원하며 없는 정적 파일과 `/api/`는 404를 반환합니다.
CI는 설치·ESLint·서식·단위 테스트·타입 검사·빌드·Playwright/axe·이미지 빌드를 수행하도록 구성합니다.
이미지 빌드 중 `nginx -t`로 설정을 검사합니다. 배포는 구성하지 않습니다.

## 협업

[Discord·Mattermost 개발 알림](docs/notifications.md)에서 알림 범위·Secrets 등록·활성화 순서를 확인합니다.

- [에이전트 작업 지침](AGENTS.md)
- [공통 개발 규칙](docs/engineering/team-rules.md)
- [저장소별 개발 기준](docs/engineering/development.md)
- [Codex·팀 코드 리뷰](docs/engineering/code-review.md)
- [보안 검토 정책](SECURITY.md)

[개발 지침](AGENTS.md)을 따릅니다. 초기 설정은 [#1](https://github.com/im-hear/imhear-frontend/issues/1)에서 관리합니다.

## 초기 설정 검증 기록

2026-12-01 로컬 검증: ESLint, Prettier, Vitest 1개, 타입 검사, Vite 빌드, npm 취약점 0건, Docker 이미지 빌드와 HTTP 200 통과.
GitHub Actions는 설정만 추가했으며 원격 실행 결과는 아직 없습니다.
