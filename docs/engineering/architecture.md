# Frontend 구조·상태 기준

기준일: 2026-12-20, 구조 이슈 #45·상태 전환 #48·HTTP 전환 #52. Vue 3·TypeScript·Vue Router·Vite·Tailwind를 사용한다. 공유 상태는 Pinia 4.1.1, REST transport는 Axios 1.22.0(MIT)을 사용한다. 기능별 응집과 익숙한 Vue 폴더를 함께 사용하고 URL·API·인증·접근성·음성·PWA 계약을 보존한다.

## 현재 구조와 코드 탐색

```text
src/
  main.ts                  # 앱 시작
  App.vue                  # 앱 셸·공통 조작
  app/router/index.ts      # 라우트·진입 제어
  assets/styles/main.css   # 공통 스타일·토큰
  components/
    common/                # 앱 공통 조합 UI: AppToast·PwaInstall 등
    ui/                    # 도메인 비종속 UI: BaseDialog·AppIcon 등
    layout/                # 기능을 조합하는 앱 셸 UI: PwaStatus
  features/
    auth/                  # 가입·로그인·복구·회원 세션
    stock/                 # 종목·시세·차트·구간 소리
    watchlist/             # 관심 종목 상태
    portfolio/             # 자산·계좌 연결 안내
    profile/               # 프로필 동의 안내
    trading/               # 주문 미리보기
    agent/                 # 대화·음성 호출
    news/                  # 회사 검색·뉴스·공시
    accessibility/         # 보기 설정·음성·키보드/화면읽기 조정
  views/                   # 라우트 진입 화면: *View.vue
  stores/                  # 앱 전체 PWA·토스트 상태
  lib/                     # 공통 외부 경계: http.ts
  utils/                   # 도메인 비종속 함수: format·spoken 등
public/assets/             # 고정 URL 폰트·일러스트
tests/                     # 아래 테스트 배치 기준 참조
```

- `features/stock`은 종전 `features/market`과 전역 시세 코드를 모은 위치다. 화면 이름 `MarketView`와 `/stocks/:symbol` 등 기존 URL은 기능 폴더 이름과 별개다.
- feature 내부에는 실제 필요한 `api`, `components`, `composables`, `stores`, `utils`, `constants`, `types`만 만든다. 같은 기능에 모든 폴더를 강제하거나 빈 폴더·전체 재수출용 index barrel을 만들지 않는다.
- Vite가 처리하는 소스와 단위 테스트는 `@/`로 `src`를 참조한다. Node가 직접 실행하는 도구와 그 런타임 의존 모듈은 상대 경로·명시한 `.ts` 확장자를 유지한다. tsconfig 별칭만 추가해도 Node가 같은 경로를 해석한다고 가정하지 않는다.
- `views/*View.vue`는 route 파라미터·화면 조합·배치를 맡는다. HTTP 검증·금융 계산·구독 제어·대화 workflow는 소유 feature로 분리한다. 컴포넌트는 typed props/emits로 협력한다.
- `components/ui`는 도메인 규칙 없는 기본 UI, `components/common`은 여러 화면에서 사용하는 앱 공통 UI다. 여러 화면에서 사용해도 시세 차트는 `features/stock/components/PriceChart.vue`, 음성 조정은 `features/accessibility`가 소유한다.
- `src/api`, `src/domain`, `src/composables`, `src/pages`, `src/shared`를 다시 만들지 않는다. 기존 `model`의 순수 규칙은 feature `utils`, 공유 상태는 feature `stores`, 기존 feature `ui`는 `components`에 둔다.
- 번들 import 자산은 `src/assets`, `/assets/...` 고정 URL 자산은 `public/assets`에 둔다. 폰트·일러스트의 기존 URL과 PWA 캐시 정책을 보존한다.

## 의존 방향과 위치 선택

`app`·`App.vue`·`views`가 feature와 공통 모듈을 조합하고, feature는 공통 UI·`lib`·`utils`를 사용한다. 공통 UI·lib·utils는 feature·view·router를 역참조하지 않는다. `components/layout`은 앱 셸에서 기능을 조합하는 위치이며, `PwaStatus`처럼 접근성 오디오 중지와 PWA 상태를 함께 다루는 UI를 둔다. feature끼리 재사용할 때는 기존의 작은 타입·함수 계약을 명시적으로 import하고 상대의 내부 상태를 직접 변경하지 않는다. 순환 참조를 피하고 도메인 코드를 편의상 공통 utils로 옮기지 않는다.

| 작업                                 | 찾을 위치                                                                                                                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 시세 REST/분봉 검증·SSE 연결         | `features/stock/api/market.api.ts`, `quoteStream.ts`                                                                                                             |
| 종목 상세 수명·요청 경쟁·화면 스냅샷 | `features/stock/composables/useStockMarket.ts`                                                                                                                   |
| 차트·순수 낭독/음향 규칙             | `features/stock/components`, `features/stock/utils`                                                                                                              |
| 회원 API·세션·가입 단계              | `features/auth/api`, `stores/session.ts`, `composables/useEnrollment.ts`                                                                                         |
| 회사 검색·뉴스/공시 요청과 목록      | `features/news/api/documents.api.ts`, `composables`, `components`                                                                                                |
| 보기 설정·음성 소유권                | `features/accessibility/stores/preferences.ts`, `stores/audio.ts`                                                                                                |
| 관심 목록·대화 상태                  | `features/watchlist/stores`, `features/agent/stores`                                                                                                             |
| 앱 공통 알림·설치 상태               | `stores/toast.ts`, `stores/pwa.ts`                                                                                                                               |
| 종목 타입·목록·예시 뉴스·주문 계산   | `features/stock/types/stock.types.ts`, `features/stock/utils/stockCatalog.ts`, `features/news/constants/sampleNews.ts`, `features/trading/utils/orderPreview.ts` |
| 공통 HTTP 경계·표시 변환             | `lib/http.ts`, `utils/format.ts`                                                                                                                                 |

예를 들어 차트 오류를 고칠 때 `views/StockView.vue`에서 사용 feature를 확인하고 API → composable → 컴포넌트의 소비 경로와 `tests/unit/features/stock` 및 `tests/e2e/app`의 회귀를 함께 찾는다. 새 기능 파일은 소유 도메인부터 정하고 같은 변경 이유와 테스트 경계로 분리한다.

## 상태 소유권과 데이터 접근

| 상태                                      | 소유 위치                                          |
| ----------------------------------------- | -------------------------------------------------- |
| 모달 열림·입력·선택 등 단일 UI 상태       | 컴포넌트                                           |
| 요청 취소·시세 구독·재사용 상호작용       | feature composable, 생성/정리 책임 명시            |
| 인증 UI·접근성 설정·관심 목록             | 소유 feature의 Pinia store                         |
| PWA·토스트 UI                             | 최상위 Pinia stores                                |
| 페이지 전용 대화·시세 요청                | 생성한 페이지/composable, 이탈 시 요청 정리        |
| 토큰·갱신·오디오·설치 이벤트 등 실행 자원 | 비공개 컨트롤러 런타임, 직렬화/영구 저장 제외      |
| 서버 시세·계좌·주문 결과                  | feature API와 단일 조회 상태, 중복 store 복제 금지 |
| 정렬·탭·종목 등 공유 가능한 탐색 조건     | 필요한 경우 route/query, 개인정보 제외             |

- `main.ts`에서 앱별 `createPinia()`를 설치한다. 공유 상태는 `defineStore()`와 고유 ID를 사용하고, setup/composable에서 생성한 인스턴스를 비동기 콜백까지 유지한다. import 시점 호출과 앱 전역 mutable singleton을 새로 만들지 않는다. 컴포넌트 밖에서는 소유 Pinia를 명시한다.
- 인증 성공/실패의 토스트·낭독도 setup에서 바인딩한 피드백을 사용한다. 비동기 로그인 완료 시 전역 active Pinia로 토스트나 설정을 다시 선택하지 않는다. 서로 다른 앱의 설정·알림이 섞이지 않는지 검사한다.
- 상태/getter를 분해할 때 `storeToRefs()`를 사용한다. 설정/관심의 저장은 기존 키와 검증한 필드만 허용한다. 스토어 전체를 저장하는 persist 플러그인은 사용하지 않는다.
- 인증은 `createAuthSession(pinia)`가 같은 앱의 인증 UI store와 비공개 컨트롤러를 결합하고 기존 `useAuthSession()` 주입 인터페이스를 유지한다. Access Token·비밀번호·일회 인증·WebAuthn 응답·갱신 Promise는 `$state`뿐 아니라 action 인수와 devtools 기록에서도 제외한다. `accept(tokens)`·비밀번호 로그인 같은 민감 메서드를 Pinia action으로 노출하지 않는다.
- PWA의 설치 Event·SW 갱신 함수, 토스트의 초점 복귀 DOM, 오디오 Context/노드와 AbortController는 비공개 런타임에 둔다. `markRaw()`는 프록시 제어, `skipHydrate()`는 hydration 제어이며 직렬화/비밀값 노출을 막는 기능이 아니다.
- 페이지 수명 대화와 요청 취소를 무조건 앱 공유 store로 바꾸지 않는다. 오디오는 한 브라우저의 TTS/효과음/STT를 조정하는 실행 컨트롤러이며 앱 종료·중지 시 명시적으로 정리한다. 수명이 다른 상태를 하나의 전역 store로 합치지 않는다.
- 오디오 알림 바인딩은 `App.vue`의 scope가 소유한다. 바인딩 교체·현재 바인딩 해제에서 이전 작업을 무효화하고, 이전 cleanup은 새 바인딩을 건드리지 않는다. handler 함수의 동일성으로 바인딩 수명을 판정하지 않는다. 작업 시작 시 알림 소유자를 캡처하고 성공/실패·TTS 콜백과 콜백 이후 상태 변경도 소유권·sequence를 확인한다. 앱 부트스트랩에서 전역 오디오를 중복 중지하지 않는다.
- module-level mutable singleton을 새로 늘리지 않는다. 유지하는 singleton은 소유자·초기화·사용자 전환·dispose 정책을 명시한다. 계좌/대화가 사용자 간 섞이지 않게 한다.
- `lib/http.ts`는 비공개 Axios 인스턴스와 AppError를 제공한다. 인증·시세·뉴스·공시 REST를 공통화하되 feature API의 응답 검증·전용 오류와 페이지별 요청 수명은 보존한다. 컴포넌트에서 Axios/fetch를 직접 호출하거나 증권사 SDK·토큰 처리를 추가하지 않는다.
- Access Token은 메모리, Refresh는 HttpOnly 쿠키다. 세션 갱신·CSRF·로그아웃·이메일 verificationId 계약은 [인증 계약](../passkey-auth.md)을 따른다. 민감 상태를 localStorage/PWA cache에 저장하지 않는다.
- 실시간 구독과 AbortController·타이머·AudioNode를 명시적으로 해제한다. 라우트 전환·재마운트·로그아웃 뒤 중복 수신과 오래된 응답을 검증한다.
- 서버가 권위 있는 금융 상태를 소유한다. 승인/체결을 낙관적으로 확정하지 않는다.
- composable은 `useXxx`, 컴포넌트는 PascalCase, 라우트 화면은 `*View.vue`로 이름 짓는다. 도메인 타입과 외부 DTO를 분리하고 응답을 unknown에서 검증한다.
- Tailwind theme/token과 공통 UI variant로 일관성을 유지한다. 접근성은 모든 feature의 완료 조건이며 폴더 위치가 키보드·이름/역할/상태·초점·오류 안내를 대신 보장하지 않는다.

## HTTP 경계와 인증 소유권

- Axios 인스턴스는 `lib/http.ts` 안에서만 생성·사용한다. 브라우저의 redirect 거부를 보존하기 위해 fetch adapter를 명시한다. 요청은 같은 출처의 `/api/`로 한정하고 same-origin 쿠키·no-store·15초 제한·AbortSignal을 적용한다. SSE는 EventSource가 연결·재연결을 소유한다.
- `requestResponse`는 HTTP status·headers·JSON 읽기를 제공하고 feature가 성공 스키마와 실패 코드를 해석한다. 인증의 `request`는 기존 AppError 계약을 유지한다. AxiosError/config/request/response 자체를 반환하거나 로그에 기록하지 않는다.
- 헤더 수신 뒤에는 본문 단절·timeout·취소에서도 요청별 status를 보존한다. 하나의 비공개 fetch decorator가 요청별 콜백으로 status를 먼저 확보하고 실제 fetch 전에는 해당 콜백 옵션을 제거한다. Axios text adapter가 본문 읽기와 제한 시간·취소·정리를 소유한다. 요청마다 새 env.fetch를 생성하거나 전역 status를 사용하지 않는다. 빈 202/204의 브라우저 동작도 검사한다. 인증은 명시적 취소를 401 갱신 대상으로 취급하지 않는다.
- Access Token을 Axios defaults·전역 interceptor·Pinia에 보관하지 않는다. 요청별 Authorization과 CSRF 헤더는 인증 API가 설정한다. single-flight refresh·사용자 세대·로그아웃은 인증 컨트롤러가 계속 소유한다. interceptor 기반 자동 갱신·재전송과 자동 쓰기 재시도를 추가하지 않는다.
- transport 테스트는 Axios를 통째로 mock하지 않고 실제 adapter가 만든 요청과 응답을 검사한다. 취소·timeout·리다이렉트·잘못된 JSON·오류 원문 비노출과 기존 기능별 계약을 검증하고, 실제 쿠키/프록시는 Docker 인증 흐름에서 확인한다.
- 401 헤더 후 본문 실패는 transport 상태 보존뿐 아니라 실제 인증 세션의 갱신 1회·회원 재조회·갱신 401 시 초기화까지 검사한다. 동시 요청의 status 격리와 로그아웃 후 늦은 실패도 포함한다. Node HTTP 서버에서 헤더를 실제 전송한 뒤 본문을 끊거나 지연하는 브라우저 회귀를 기존 앱 CI에 둔다.

## 테스트 배치와 변경 검증

```text
tests/
  unit/                    # src의 소유 기능/역할을 반영
    features/              # auth·stock·news·accessibility 등
    components/common/
    stores/
    utils/
    App.test.ts
  fixtures/
    stock/                 # 시세 응답·EventSource 대역
    news/                  # 뉴스 응답·제공/소비 경계 계약
  e2e/
    app/                   # 화면·동작·axe·세션 DOM
    auth/                  # 실제 Spring 회원/가상 인증기
    auth-binding/          # 공유 쿠키 다중 탭
    docker/                # Nginx 인증 프록시
    pwa/                   # 캐시·오프라인
```

소스 이동 시 import·router lazy import·테스트·fixture·설정·CI 경로·실행 문서도 함께 수정한다. URL·E2E selector·키보드 순서·localStorage 키/버전은 보존한다. 기존 테스트 발견 개수와 통과/생략 개수를 비교해 경로 이동으로 검사가 누락되지 않았는지 확인한다. 실제 명령은 README와 설정을 기준으로 한다.

단위 검사는 순수 규칙·API 검증·composable·UI를, E2E는 사용자 흐름과 네트워크 경계·오류·취소를 확인한다. `tests/fixtures`의 합성 자료를 제품 번들로 import하지 않는다. 실제 모바일 보조기술 검수는 자동 axe/데스크톱 에뮬레이션과 구분한다. [검증 기준](quality-gates.md), [성능 기준](performance.md), [예외처리 기준](error-handling.md)을 함께 적용한다.

## 공식 참고

[Vue composable](https://vuejs.org/guide/reusability/composables.html),
[Vue 상태 관리](https://vuejs.org/guide/scaling-up/state-management.html).
[Pinia 스토어 정의](https://pinia.vuejs.org/core-concepts/),
[컴포넌트 밖 스토어 사용](https://pinia.vuejs.org/core-concepts/outside-component-usage.html),
[Pinia 테스트](https://pinia.vuejs.org/cookbook/testing.html).
위 폴더 규격은 Vue의 강제가 아닌 ImHear의 팀 규칙이다.
