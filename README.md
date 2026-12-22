# imhear-frontend

Vue 3·TypeScript·Vite·Tailwind CSS 기반 모바일 금융 UI입니다.
공유 상태는 Pinia 4.1.1로 관리합니다. [상태 소유권과 사용 기준](docs/engineering/architecture.md#상태-소유권과-데이터-접근)을 참고하세요.
Figma의 랜딩·보기 설정·홈·검색·관심·종목 상세·주문 확인·자산·뉴스·알림·에이전트 화면을 구현합니다.
종목 상세·홈 목록·검색·관심 목록·에이전트 현재가는 **Spring 시세 API**를 조회합니다. 뉴스·공시는 **Spring 뉴스·공시 API**의 수집 자료를 조회합니다. 이메일·비밀번호 가입과 선택 패스키 로그인·복구는 Spring 회원 API와 연결합니다. 홈과 내 자산에서 본인에게 연결된 키움 모의계좌를 조회합니다. 주문 한도 조회, 초안, 패스키 재인증과 모의주문 제출은 Spring 주문 API를 사용합니다. AI 분석과 체결 동기화는 후속입니다. 가입 시 개인 자금을 발급하지 않습니다. 키움·KIS 응답을 검증하며, 키움 종목 상세는 SSE로 현재가를 갱신합니다. [키움 상세 연동·실행·검증](docs/kiwoom-stock-detail.md)을 참고하세요.
[디자인 기준](DESIGN.md)과 [구현 계획/검증 범위](docs/superpowers/plans/2026-12-04-mobile-ui.md)를 참고하세요.

## 준비와 실행

Node.js 26.13.1 LTS와 npm 11을 사용합니다. `.node-version`과 `.nvmrc`에 버전을 기록했습니다.
기존 fnm을 사용하는 경우 `fnm install 26.13.1` 후 `fnm use 26.13.1`로 선택할 수 있습니다.

```powershell
npm ci
npm run dev
```

http://127.0.0.1:5173 에 접속합니다. Spring을 연결하지 않으면 종목 상세에 조회 실패가 표시되며 예시 가격으로 대체하지 않습니다.
개발 서버의 `/api/`는 기본 http://127.0.0.1:8080 으로 전달합니다. 다른 주소는 셸의 MARKET_API_TARGET으로 지정합니다(VITE_*가 아닌 서버 전용 설정).
`.env.example`은 템플릿이며, Vite의 `VITE_*` 변수는 브라우저에 공개되므로 비밀값을 넣지 않습니다.

## Vercel 배포와 API 연결

브라우저는 배포 주소의 `/api/v1/...`을 호출합니다. [vercel.json](vercel.json)은 이 경로를 EC2 Nginx의 `https://13.125.117.165/api/v1/...`로 전달하고 API 응답에 `Cache-Control: private, no-store`를 설정합니다. 서버 주소를 변경할 때는 HTTPS 인증서와 rewrite 목적지를 함께 확인합니다. `MARKET_API_TARGET`은 로컬 개발 서버에만 적용됩니다.

- Preview와 Production은 같은 백엔드를 사용합니다. 신뢰할 수 있는 Preview에서만 검증하고 백엔드의 허용 Origin과 패스키 RP ID를 임의로 확장하지 않습니다. 공개 API 범위는 Nginx에서 관리합니다.
- 새 Vue 경로는 SPA rewrite에도 추가하고 `npm test -- tests/unit/vercel.test.ts`로 확인합니다. `/assets`는 자산 화면이며 `/assets/...`는 정적 파일 경로입니다.

배포 후 아래 주소를 검증할 배포 주소로 바꿔 실행합니다. 본문과 쿠키는 출력하지 않습니다.

```sh
site=https://imhear-frontend.vercel.app
for path in /api/v1/auth/csrf /api/v1/quotes/005930 /api/v1/unknown /stocks/005930 /assets; do
  curl -sS -o /dev/null -w "$path %{http_code} %{content_type}\\n" "$site$path"
done
```

CSRF는 200 JSON, 미등록 API는 404, 두 화면은 200 HTML이어야 합니다. 시세가 503 JSON이면 EC2 직접 응답과 비교하고 `MARKET_UNAVAILABLE`이면 시세 저장소와 수집 설정을 확인합니다. 이는 시세 조회 성공으로 집계하지 않습니다.
브라우저에서도 새로고침 후 정적 파일 로드, API 캐시 금지, 세션 쿠키 유지와 CSRF 검증을 확인합니다. 시세 스트림을 활성화한 환경에서는 SSE 이벤트 수신과 연결 종료 후 재연결까지 확인합니다.

## HTTP 요청

인증·시세·뉴스·공시 REST는 Axios 1.22.0(MIT)을 사용합니다. 공통 설정은 `src/lib/http.ts`에 있고, 기능별 응답 파서와 오류는 각 feature API가 관리합니다. fetch adapter로 same-origin 쿠키·no-store·리다이렉트 거부를 유지하며 기본 요청 제한은 15초입니다. 페이지의 AbortSignal 취소와 SSE EventSource도 유지합니다.

토큰·CSRF·갱신은 기존 인증 컨트롤러가 관리합니다. Axios 기본 헤더에 토큰을 저장하거나 실패한 쓰기 요청을 자동 재전송하지 않습니다. [HTTP 경계와 사용 기준](docs/engineering/architecture.md#http-경계와-인증-소유권)을 참고하세요.

## 패스키 회원 인증

모드 선택 후 로그인 화면에서 패스키를 먼저 제시합니다. 이메일과 비밀번호로도 로그인할 수 있으며 비밀번호 찾기와 패스키 복구를 제공합니다. 일반 회원가입은 이메일 확인·비밀번호·동의로 완료합니다. 패스키와 복구 코드는 보안 설정에서 선택합니다.
가입 이후 설정에서 화면을 조절합니다. 패스키는 http://localhost:5173에서 사용하세요.
[가입·로그인·복구 흐름과 검증 방법](docs/passkey-auth.md)을 참고하세요.

## 차트 구간 소리

종목 상세 **1일 → 가격 흐름 듣기 → 구간 소리 듣기**에서 표시된 1분봉 종가 흐름을
최대 12초의 상대 음높이로 재생합니다. 버튼을 누르면 바로 재생하며 중지·다시 듣기를 제공합니다. 설명은 별도 ‘구간 설명 읽기’에서 들을 수 있습니다.
재생 중 차트는 고정하고 현재가 SSE는 유지합니다. 1주/3개월은 이번 지원 범위가 아닙니다.
[사용 방법·축약 기준·검증 범위](docs/chart-sonification.md)를 참고하세요.

## 홈 시세와 관심종목

홈은 국내 지원 종목 6개를 거래대금·거래량·등락률·시가총액 기준으로 정렬합니다. 관심종목은 이 기기에 저장한 목록과 동기화합니다.
Spring의 GET `/api/v1/market/ranking`은 5초, `/api/v1/market/indices`는 30초 간격으로 조회합니다. 네이버 증권의 공개 응답을 표시하며 공급 시각은 한국 시간입니다. 비공식 응답이므로 지연이나 중단이 있을 수 있습니다. 상세 차트와 주문은 기존 키움 데이터 경로를 유지합니다.
로고 출처는 [종목 로고](docs/stock-logos.md)를 참고하세요.

## 개발용 목업 시세

BE·DATA·Docker 없이 차트와 SSE를 확인하려면 별도 터미널에서 실행합니다.

```sh
npm run dev:mock
```

http://localhost:5174/stocks/005930 (삼성전자) 또는
http://localhost:5174/stocks/000660 (SK하이닉스)에 접속합니다.
홈에 있는 6종목을 지원합니다. 기존 실제 연동 서버 5173과 함께 실행할 수 있습니다.
화면 맨 위의 **테스트 시세**와 종목의 **예시 데이터** 표시를 확인하세요.

- 1일은 1,440개 1분봉, 1주는 168개 60분봉을 생성합니다.
- 가격은 고정 수식으로 상승·하락·횡보를 만들며 같은 종목·시각은 같은 결과입니다.
- 3초 간격으로 SSE를 보내며 최초/재연결에는 동일 시계의 최신 snapshot을 보냅니다.
- 분봉은 기존 화면의 별도 조회 주기로 갱신합니다. 마지막 봉 종가는 같은 시점의 현재가와 일치합니다.
- 연속 24시간의 **가상 데이터**입니다. 실제 거래시간·휴장일·키움 과거 이력이 아닙니다.
- dataset은 replay-kiwoom-demo, sample=true입니다. 실제 DB·Kafka·증권사에 연결하지 않습니다.
- 기존 차트 선택/선·봉 전환 검증용입니다. 과거 영역 패닝·확대/축소를 추가하는 기능은 아닙니다.

경계 상태는 실행 중인 목업 서버를 Ctrl+C로 종료한 뒤 원하는 명령으로 다시 실행합니다.
모두 같은 5174 주소를 사용하며 브라우저를 새로고침합니다.

| 명령                      | 분봉 응답                    |
| ------------------------- | ---------------------------- |
| `npm run dev:mock`        | 충분한 연속 데이터           |
| `npm run dev:mock:single` | 봉 1개                       |
| `npm run dev:mock:empty`  | 빈 목록 (현재가는 계속 제공) |
| `npm run dev:mock:gaps`   | 매 시간 10분 누락            |

mock 모드에서 미지원 API는 404이며 실제 BE로 우회하지 않습니다.
목업은 Vite 개발 서버에만 등록되고 배포 빌드에는 포함되지 않습니다.
`vite build --mode mock`도 거부합니다. 실제 연동은 기존 `npm run dev` / 5173을 사용합니다.

이 목업은 차트·낭독 비교 검증을 위한 임시 데이터입니다. 실제 이력 연동과 비교 검증을 마친 뒤
시연용 생성기·목업 서버·실행 명령은 삭제할 예정입니다. 삭제 시 Vite import와 관련 문서도 함께
정리하고, 회귀 테스트에 필요한 최소 데이터는 별도 테스트 픽스처로 보존합니다.

## 뉴스·공시

`/news`와 종목 상세의 뉴스·공시 탭에서 제목 듣기, 원문 링크와 커서 더 보기를 제공합니다. 홈 관심종목, 보유 종목, 에이전트에서도 기업별 자료로 이동합니다. Spring 문서 저장소와 별도 뉴스·공시 수집기가 필요합니다.
[API 의존성·실행 방법·PWA 정책](docs/documents-ui.md)을 먼저 확인하세요. backend #26 적용이 필요합니다.

## 검사와 빌드

```powershell
npm run lint
npm run format:check
npm test
npm run build
npm run preview
npm run test:pwa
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

PWA는 프로덕션 빌드에서 활성화됩니다. 설정의 **앱으로 이용하기**에서 설치하며, 정적 화면만 캐시합니다.
오프라인에서 시세·잔고를 갱신하거나 주문을 자동 재전송하지 않습니다. [PWA 실행·캐시 정책](docs/pwa.md)을 참고하세요.

랜딩은 큰 글씨·음성 모드를 한 줄에서 선택합니다. [모드 선택 이미지 기록](docs/design/mode-selection-assets.md)에 살색 귀와 작은·큰 ‘가’의 원본·프롬프트를 보관합니다.

두 모드의 글자 크기는 5개 기준점을 Tab으로 이동하고 Enter·Space·터치로 적용합니다. 도움말의 세부 설정은 **보기 설정 → 조작·화면읽기**에서 변경합니다. 음성 모드는 한 열의 행동 버튼과 텍스트를 우선하며 차트 그림을 직접 열 수 있습니다. [음성 모드 조작 계약](docs/design/voice-mode-simplification.md)과 [후속 검증 기록](docs/verification/2026-12-07-voice-simplicity.md)을 참고하세요.

음성 모드에서 **A 키** 또는 **빈 곳 세 번 터치**로 에이전트의 중앙 마이크를 켭니다. 방향키는 항목 이동, Enter는 선택, Backspace는 앱 안의 이전 페이지 이동입니다. 입력창·차트·열린 모달에서는 기존 조작을 유지하며 화면읽기 사용 시 앱 단축 조작을 중지합니다. A 키·세 번 터치는 보기 설정에서 각각 끌 수 있고 에이전트 버튼은 계속 제공합니다. 3D 이미지와 화면 대비 선택 UI는 두 모드에서 동일합니다.

## 화면과 연결 범위

- `/` 시작, `/setup` 초기 보기 설정, `/home` 홈.
- `/search`, `/watchlist`, `/stocks/005930`, `/assets`, `/orders`, `/order/005930?side=buy`.
- `/news`, `/notifications`, `/settings`, `/profile`, `/login`, `/signup`, `/recover`, `/agent`.
- 상단 프로필 아이콘은 `/profile`로 연결됩니다. 로그인 전 상태에서 로그인·회원가입, 자산·관심·주문 내역, 현재 보기 설정 요약·알림을 제공합니다. 실제 사용자나 로그인 완료 상태를 만들어 표시하지 않습니다.
- 투자 에이전트(`/agent`)의 글자나 빈 곳을 빠르게 세 번 터치하거나 **음성 대화** 버튼을 누르면 중앙 마이크 모달에서 인식을 시작합니다. 인식 종료 시 확정된 질문을 한 번 자동 전송합니다. 종목 이름·6자리 코드를 식별해 Spring 현재가를 조회하며 주문 요청은 초안 화면으로 안내합니다.
- `/agent?voice=1`로 바로 진입하면 모달에서 인식을 시작합니다. 브라우저 지원·마이크 권한이 필요하며, 미지원·권한 거절 시 직접 입력으로 검색할 수 있습니다. 중지·닫기·빈 결과·오류는 자동 전송하지 않습니다.
- 입력창·버튼·링크 조작, 드래그·스크롤·다중 터치는 호출에 포함하지 않습니다. 보기 설정에서 세 번 터치 호출만 독립적으로 끌 수 있고, 키보드·화면 읽기 기능에는 **음성 대화** 버튼 대안을 제공합니다. 기본 제스처를 취소하지 않습니다.
- 터치 간격 600ms 이내, 누름 350ms 이내, 이동 16px 이내, 연속 위치 72px 이내는 실기기 검수를 위한 임시 상호작용 기본값입니다(`src/utils/tripleTap.ts`). 화면 읽기 기능 사용 시 실제 제스처 전달 여부는 별도 검수가 필요합니다.
- 종목 상세는 GET /api/v1/quotes/{symbol}, GET /api/v1/bars/{symbol} 응답을 런타임 검증합니다. 잘못된 종목·버전·시각·금액·OHLCV·dataset·JSON/HTML 응답을 거부합니다. URL의 state 값은 운영 데이터 상태를 바꾸지 않습니다.
- 1일은 마지막 수신 시세 기준 최근 24시간의 1분봉, 1주는 최근 7일의 60분봉입니다. 수집된 구간만 표시하고 결측 구간은 선을 끊습니다. 3개월은 한국 날짜 기준으로 키움 KRX 비수정주가 데이터셋의 `GET /api/v1/charts/{symbol}`에서 일봉·주봉·월봉을 조회합니다. 관측한 구간의 잠정 집계이며 전체 이력의 완전성은 확인되지 않았습니다.
- 경향 글과 TTS는 같은 수집 봉 배열의 첫 시가·마지막 종가·변화액·시각을 사용합니다. 전체 기간의 경향으로 확대하지 않으며 2개 미만의 봉·미수집 기간·시간 간격은 안내합니다.
- **시세 변화음 시작**으로 오디오를 활성화하면 유효한 최신 체결의 상승·하락을 소리로 전달합니다. 첫 값·보합·역순·미래·지연·예시·REST 조회값은 변화음을 내지 않습니다. 전체 소리 중지·낭독·음성 인식·봉 탐색은 변화음을 해제하며 다시 시작할 수 있습니다.
- 키움 상세 현재가는 REST 초기 조회 후 SSE로 갱신하고, 분봉은 화면이 보일 때 5초 간격으로 별도 조회합니다. KIS 현재가는 기존 polling을 유지합니다. 자체 음성 낭독 중에는 화면의 스냅샷을 유지하고 최신 수신 한 건을 보류했다가 종료 후 적용합니다. 직접 재조회하면 낭독을 멈추고 새 데이터로 바꿉니다. 종목/기간 전환·화면 이탈은 이전 요청을 취소하고 늦은 응답을 무효화합니다.
- 화면 가격과 현재가 읽기는 같은 API 응답의 가격·원천 asOf를 사용합니다. 전일 종가·등락은 아직 원천 계약이 없어 생성하지 않습니다. 조회 실패 시 이전 값은 마지막 확인값으로만 남기며 replay 고지는 오류 후에도 유지합니다.
- 종목 상세에서 최신 시세가 확인되면 모의 매수/매도로 이동합니다. 예시·지연 시세에서는 비활성화합니다.
- 관심 목록과 보기 설정만 로컬에 보존합니다. 인증 정보·채팅·음성 원문은 저장하지 않습니다.
- 모의주문은 사용자가 조건을 확인하고 패스키로 인증할 때만 제출합니다. 접수와 체결을 구분합니다.
- 에이전트 현재가 도구는 실제 Spring 조회이며 LLM 분석은 아닙니다. 취소·10초 초과·연결 실패·미수신 상태를 표시하고 예시 가격으로 대체하지 않습니다. 에이전트는 주문을 실행하지 않습니다.

`src/features`에 도메인별 API·컴포넌트·상태·순수 로직을 모으고, 라우트 화면은 `src/views/*View.vue`로 분리했습니다. [구조·코드 탐색 기준](docs/engineering/architecture.md)을 참고하세요.

- 앱 진입은 `src/main.ts`, 앱 셸은 `src/App.vue`, 라우트는 `src/app/router/index.ts`, 스타일은 `src/assets/styles/main.css`입니다.
- 공통 UI는 `src/components/common`·`ui`, 기능을 조합하는 앱 셸 UI는 `src/components/layout`, PWA·토스트 상태는 `src/stores`, 공통 Axios transport는 `src/lib/http.ts`, 도메인 비종속 함수는 `src/utils`에 둡니다.
- 단위 검사는 `tests/unit`에서 소유 기능의 경로를 반영하며, fixture는 `tests/fixtures/{stock,news}`, Playwright는 `tests/e2e/{app,auth,auth-binding,docker,pwa}`에 둡니다.
- 기능별 내부에 필요한 폴더만 만들며 빈 폴더·전체 재수출용 index 파일은 추가하지 않습니다. REST 요청은 공통 Axios transport, 공유 상태는 Pinia로 관리합니다. 기능별 응답 검증과 SSE EventSource는 유지합니다.

## 상태 관리

앱별 Pinia 인스턴스에서 인증 UI·보기 설정·관심 목록·토스트·PWA 표시 상태를 공유합니다. 기능별 스토어는 `features/<기능>/stores`, 공통 스토어는 `src/stores`에 둡니다. 반응형 상태를 분해할 때는 `storeToRefs()`를 사용하며 import 시점에 스토어를 만들지 않습니다.

이메일 인증·로그인·토큰 갱신은 기존 인증 컨트롤러가 담당하고 Pinia에는 표시할 회원 정보와 로그인 상태만 둡니다. Access Token·비밀번호·일회 인증 값은 Pinia 상태/저장/인증 action 인수로 전달하지 않습니다. Refresh Token은 기존 HttpOnly 쿠키를 유지합니다. 영구 저장은 기존 보기 설정·관심 목록에 한정하고 자동 persist 플러그인은 사용하지 않습니다.

페이지 전용 대화·시세 요청과 오디오 실행 자원은 기존 컴포넌트/composable/런타임 수명을 유지합니다. DOM·설치 이벤트·오디오 객체를 스토어로 옮기거나 서버 응답을 여러 스토어에 중복 저장하지 않습니다. Pinia 도입만으로 서버 인증·정합성이나 성능이 개선됐다고 간주하지 않습니다.

뉴스·공시 목록과 이메일 기반 인증은 Spring API와 연결했습니다. 주문 제출 기록은 서버가 저장한 상태를 표시합니다.
브라우저에서 KIS·거래 DB·비밀 키를 직접 사용하지 않습니다.

Pretendard Variable과 라이선스는 `public/assets/fonts`, 독자 생성 3D 자산과 프롬프트는
`public/assets/illustrations`와 [자산 제작 기록](docs/design/3d-assets.md)에 있습니다.

## Docker

키움·KIS 현재가·분봉은 Spring 8080 포트에 연결한 뒤 `npm run dev`로 확인합니다.
`/stocks/005930`, `/stocks/000660`에서 현재가·차트·데이터 표를 제공합니다.
[DATA REST Worker](../imhear-market-data/docs/rest-market-snapshot.md)와
[Spring 연결 방법](../imhear-backend/docs/market-api.md#실제-kis-rest-데이터로-로컬-실행)을 먼저 적용합니다.
REST 현재가는 정확한 체결 기준 시각이 없어 조회 시각만 표시·낭독합니다.
차트 범위는 별도 `chartAsOf`를 사용하며, 기존 tick 응답은 `asOf`를 사용합니다.
실제 조회 결과와 replay 예시를 구분하고, 서로 다른 출처의 봉을 섞지 않습니다.

```powershell
docker compose up --build -d
docker compose down
```

Docker Desktop이 필요합니다. 포트 5173에서 정적 빌드 결과를 확인합니다.
Nginx는 SPA 새로고침을 지원하고 시세·뉴스·공시 API 경로는 BACKEND_UPSTREAM(기본 host.docker.internal:8080)으로 전달합니다. Docker DNS로 요청 시 해석하므로 백엔드보다 먼저 시작할 수 있습니다. 없는 정적 파일과 미지원 API 경로는 404이며 API 실패를 SPA 문서로 대체하지 않습니다.
일반 PR은 설치·ESLint·서식·단위·타입/빌드를 검사합니다. 인증·권한·배포 변경에는 실제 Docker 인증 검사를 추가하고, 전체 Playwright/axe·PWA는 main/develop 통합 또는 수동 실행에서 확인합니다.
이미지 빌드 중 `nginx -t`로 설정을 검사합니다. 이 CI 작업은 Docker 이미지를 배포하지 않습니다.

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

## 결함 재발 방지 CI

[검증 기준과 실행 표](docs/engineering/quality-gates.md)를 따른다. 최종 `check`는 변경 범위별 필수 검사 결과를 확인한다. 일반 PR은 빠른 기본 검사만, 인증·권한·배포·공통 의존성 변경은 Docker 인증/세션 DOM 15개·다중 탭 2개(현재 최소 17개)와 민감 캐시/오프라인 PWA 7개까지 실행한다. main/develop 푸시·수동 실행은 전체 화면/PWA 검사도 수행한다. 검증한 dist는 아티팩트로 전달해 Node 빌드 없이 같은 Nginx runtime 이미지로 조립한다. 상대 저장소 버전은 `.github/auth-peer-revision`으로 고정한다. 자동 검사의 범위와 실제 기기/브랜치 보호 설정은 구분한다.

## 키움 모의계좌 조회

패스키를 등록하고 관리자가 회원별 모의계좌를 연결한 뒤 로그인합니다. [백엔드 #42](https://github.com/im-hear/imhear-backend/issues/42)의 같은 출처 프록시에 `/api/v1/accounts`와 하위 경로를 전달해야 합니다. Nginx에서 `/assets`는 SPA 진입점으로, `/assets/` 아래 파일은 정적 자원으로 구분합니다.

- 홈은 계좌 목록과 잔고를 조회합니다. 내 자산(`/assets`)은 잔고 조회 후 보유 종목까지 조회합니다. 각각 한국 시간 기준 조회 시각을 표시합니다.
- 예수금과 자산평가금액은 서버의 원화 값을 그대로 표시합니다. 보유 종목 조회가 실패하면 잔고는 유지하고 다시 시도할 수 있습니다.
- 미연결 회원에게는 연결 안내를 표시합니다. 가입만으로 자산이 생성되지 않습니다. 키움 키와 계좌번호는 서버에서만 관리합니다.

## 키움 모의 주문 초안과 제출

[백엔드 #53](https://github.com/im-hear/imhear-backend/pull/53)과 회원 DB V8, 패스키 등록 및 모의계좌 연결이 필요합니다. 패스키 등록 주소와 같은 보안 출처(HTTPS 또는 localhost)를 사용합니다. 서버의 `ORDER_PAPER_ENABLED`는 기본적으로 꺼져 있습니다. 활성화하면 인증 직후 키움 모의투자 서버에 주문이 전송됩니다.

1. 종목 상세 또는 에이전트에서 초안 화면으로 이동합니다. 예시 경로는 `/order/005930?side=buy`입니다. 종목과 매매 구분만 전달하며 화면 시세는 사용하지 않습니다.
2. 지정가 또는 시장가를 선택하고 한도를 조회합니다. 매수는 현금 한도, 매도는 매도 가능 수량의 환산액을 표시합니다. 시장가 매수 가능 수량은 상한가 기준이며 예상 금액은 현재가 기준입니다.
3. 수량을 입력하고 **초안 만들기**를 누르면 서버에서 한도를 다시 확인합니다. 만료 전 **초안 다시 확인**으로 저장된 조건을 조회합니다. 이 단계에서는 주문을 전송하거나 자산을 예약하지 않습니다.
4. 계좌 식별자 끝자리, 종목, 매수·매도, 수량, 가격을 검토합니다. **주문 조건을 확인했어요**를 선택하고 **패스키로 모의주문 제출**을 누르면 초안에 연결된 기기 인증을 요청합니다. 취소하거나 초안이 만료되면 전송하지 않습니다.
5. 접수 시 주문번호가 표시됩니다. **주문·체결 내역 보기**에서 당일 주문번호와 체결 수량을 확인합니다. 전송 중이거나 결과가 미확정이면 다시 제출하지 말고 **제출 기록 다시 확인**을 누릅니다.

`/api/v1/accounts/{accountId}` 아래에서 한도 GET `/order-capacity`, 생성 POST `/order-drafts`, 확인 GET `/order-drafts/{draftId}`를 사용합니다. 생성 시 CSRF 토큰과 UUID를 전송합니다. 자동 재전송은 없으며 응답이 끊겼을 때 같은 화면에서 조건을 바꾸지 않고 직접 재시도하면 같은 키를 사용합니다. 화면 이동·새로고침 시 키와 초안을 복원하지 않습니다.

초안 경로 아래의 `POST /approval/options`와 `POST /execute`는 각각 CSRF 검사를 거칩니다. 실행 시 별도 UUID와 패스키 인증 결과만 보냅니다. 실행 응답이 유실되면 `GET /execution`으로 확인합니다. 404는 처리 실패를 뜻하지 않습니다. 202 응답 본문의 SUBMITTING과 UNKNOWN은 모두 재전송을 막습니다.

주문 화면과 주문·체결 내역(`/orders`)은 계좌의 `GET /pending-execution`으로 미확정 건을 확인합니다. 204는 지금 미확정 기록이 없다는 뜻입니다. 접수·체결 여부와 별개입니다.

### 주문·체결 내역

내 자산 또는 프로필에서 주문·체결 내역을 엽니다. 등록한 패스키와 로그인 세션이 필요합니다.
`GET /api/v1/accounts/{accountId}/orders`는 한국 시간 당일 KRX 모의주문을 조회합니다. 접수 직후 반영이 늦으면 새로고침합니다.
미체결은 잔량이 있는 행, 체결은 체결 수량이 있는 행을 보여 줍니다. 부분 체결은 양쪽에 표시합니다.
같은 주문번호가 여러 번 나타날 수 있으므로 행 수와 주문 건수는 다를 수 있습니다. 주문 단가는 실제 체결 단가와 다를 수 있습니다.
내역이 비어 있거나 조회에 실패해도 미확정 주문을 재전송하지 마세요. 조회로 제출 상태나 잠금은 변경되지 않습니다.

외부 전송 없이 확인하려면 `npm run test:e2e -- order-draft`를 실행합니다. 이 검사는 브라우저의 API 호출과 패스키 응답을 테스트 데이터로 대체합니다.
