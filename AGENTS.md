# imhear-frontend 개발 지침

이 저장소는 Vue 화면·차트·접근성·음성 안내를 담당한다.
지침은 구현 기준이며 기능의 구현 완료를 뜻하지 않는다. 현재 상태는 해당 브랜치 코드와 README에서 확인한다.

## 작업 순서

1. [README](README.md), git status, 작업 이슈를 확인한다. 기존 변경과 보류 브랜치를 보존한다.
2. [공통 규칙](docs/engineering/team-rules.md)을 읽는다. 개발·리팩터링·계약 변경은
   [이 저장소의 개발 기준](docs/engineering/development.md)에서 해당 도메인 항목을 읽는다.
   기능 구현·수정·리팩터링·PR 리뷰는 [구조·모듈 기준](docs/engineering/architecture.md)과
   [예외처리 기준](docs/engineering/error-handling.md)을 함께 적용한다.
   인증·권한·개인 데이터·외부 입력·의존성·배포를 바꾸거나 보안 검토를 할 때는 [보안 정책](SECURITY.md)을 읽는다.
3. 이슈를 먼저 만들고 원격 develop 기반 작업 브랜치를 만든다. 리뷰만 요청받았으면 체크아웃·파일을 수정하지 않는다.
4. 변경할 계약·상태·실패 조건과 확인할 결과를 정한다. 미정 금융 정책은 가정으로 구현하지 않는다.
5. 작은 단위로 구현하고 변경 동작·실패 경로를 검증한다. 기능 구현·수정·리팩터링 및 PR은
   [성능 검사 기준](docs/engineering/performance.md)에 따라 영향 평가·측정·전후 비교를 수행한다. 실제 명령은 README와 CI를 확인한다.
6. 기존 PR 템플릿으로 결과와 미검증 범위를 남긴다. 기능 PR은 develop 대상 Squash,
   develop → main 릴리스는 Merge commit을 사용한다. 팀원 Approve 후 병합한다.

뉴스·공시 응답 파서를 변경할 때는 [제공·소비 경계 계약](docs/engineering/documents-boundary-contract.md)을 읽고 서버와 동일 fixture로 공개 파서를 검사한다.

## 파일 배치

[현재 구조와 탐색 기준](docs/engineering/architecture.md)을 따른다. 라우트는 `src/app/router/index.ts`, 화면은 `src/views/*View.vue`, 도메인 코드는 `src/features/<기능>`의 api/components/composables/stores/utils/constants/types 중 필요한 위치에 둔다. 공통 UI는 `src/components/common`·`ui`, 기능을 조합하는 앱 셸 UI는 `src/components/layout`, PWA·토스트는 `src/stores`, 공통 Axios transport는 `src/lib/http.ts`, 범용 함수는 `src/utils`가 소유한다. stock은 시세·차트를, news는 뉴스·공시와 회사 검색을 소유한다. 전역 api/domain/composables/shared와 feature model/ui를 다시 만들지 않는다.

단위 검사는 `tests/unit`의 해당 소유 기능 경로, fixture는 `tests/fixtures`, 사용자 흐름은 `tests/e2e/{app,auth,auth-binding,docker,pwa}`에 둔다. 이동할 때 import·설정·CI·문서 경로와 테스트 발견 수를 함께 확인한다. `public/assets`의 고정 URL, API·쿠키/토큰·설정 저장 키·접근성·음성·PWA 계약을 보존한다. Pinia 전환은 이슈 #48의 별도 상태 변경이며 폴더 이동과 구분한다. Axios 전환은 이슈 #52에서 별도로 관리한다. 빈 폴더·재수출 전용 index는 추가하지 않는다.

## HTTP 요청과 Axios

인증·시세·뉴스·공시 REST는 `src/lib/http.ts`의 비공개 Axios 인스턴스를 사용한다. fetch adapter의 same-origin 쿠키·no-store·redirect 거부·15초 제한과 AbortSignal 취소를 유지한다. feature는 `request` 또는 `requestResponse`를 사용하며 응답 스키마와 전용 오류는 해당 feature가 검증한다. SSE는 기존 EventSource를 사용한다.

Axios 인스턴스와 기본 헤더에 사용자 토큰을 저장하지 않는다. CSRF·갱신 단일 실행·세대 검사·로그아웃은 인증 컨트롤러가 소유하며 전역 interceptor에서 갱신이나 쓰기 재시도를 추가하지 않는다. AxiosError의 config/request/response와 요청 원문은 외부 오류·로그로 전달하지 않는다. 변경 시 실제 adapter의 취소·HTTP 오류·잘못된 JSON·헤더와 기존 인증 회귀를 검사한다.

HTTP 헤더를 받았다면 본문 단절·시간 초과·취소에서도 해당 요청의 status를 보존한다. 본문 수신까지 Axios 제한 시간을 적용하고 빈 응답·실패 뒤에도 타이머와 리스너가 정리되는지 확인한다. 명시적 취소는 status가 401이어도 인증 갱신을 시작하지 않는다. 401 헤더 이후 본문 실패가 실제 인증 갱신·만료 초기화로 이어지는지 transport와 세션을 함께 통과시키고, 실제 브라우저 연결 단절/지연으로 검사한다.

## 공유 상태와 Pinia

앱마다 `createPinia()`를 생성·설치하고, 공유 상태는 소유 기능의 `defineStore()`로 관리한다. 설정·관심 목록·인증 UI는 feature, 토스트·PWA UI는 공통 stores가 소유한다. 컴포넌트 setup에서 스토어를 얻고 상태를 분해할 때 `storeToRefs()`를 사용한다. import 시점에 스토어를 실행하거나 다른 앱의 active Pinia에 의존하지 않는다. 비동기 작업은 시작 시점의 스토어 인스턴스를 캡처한다.

Access Token·비밀번호·인증 응답·WebAuthn 값·갱신 Promise는 인증 컨트롤러의 비공개 런타임에 둔다. 민감 인자를 받는 인증 메서드를 Pinia action으로 바꾸지 않는다. Pinia `$state`·직렬화·devtools action 인수에 비밀값이 없는지 검사한다. DOM·설치 Event·AudioContext·AbortController와 정리 함수도 직렬화할 상태가 아니다. `skipHydrate`·`markRaw`를 저장/노출 방지 장치로 간주하지 않는다.

기존 설정/관심 저장 키에 허용한 값만 저장하며 범용 persist 플러그인은 사용하지 않는다. 페이지 전용 대화·시세 요청과 오디오 실행 자원은 해당 수명을 유지한다. 전환 시 서로 다른 Pinia의 격리, 로그아웃/만료 후 늦은 응답, 저장 실패와 종료 정리를 회귀 검사로 확인한다.

오디오 작업은 시작 시 알림 바인딩을 캡처하고 성공·실패·TTS 완료 경로에서 소유권과 sequence를 함께 확인한다. 콜백이 새 작업을 시작할 수 있으므로 콜백 뒤 상태 변경 전에도 유효성을 재확인한다. 바인딩은 handler 함수가 같아도 별도 수명이며, 현재 App의 바인딩 해제만 오디오를 정리한다. 이전 앱의 cleanup에서 전역 오디오를 무조건 중지하지 않는다. 두 Pinia의 실제 토스트와 늦은 resume/TTS 응답을 회귀 검사한다.

## 반드시 지킬 경계

- 화면과 낭독은 같은 시세/선택 봉 스냅샷을 사용한다. 비동기 응답이나 자동 갱신이 다른 종목·시각을 섞지 않게 한다.
- 시세·모의주문 REST와 SSE는 Spring을 사용한다. 브라우저에서 KIS나 거래 DB에 직접 연결하지 않는다.
- 전맹·저시력 모드와 글자·대비·TTS·효과음 설정을 독립적으로 보존한다. 키보드·VoiceOver·TalkBack의 기본 조작을 유지한다.
- 금액·시각·계약·로그의 공통 기준은 팀 규칙을 따른다. 비밀값은 추적하지 않는 로컬 .env 또는
  실행 환경의 안전한 secret 주입으로 관리하고 문서·로그·테스트·브라우저 번들에 복사하지 않는다.
- 관련 Skill이 있으면 해당 작업에 필요한 것만 읽고 적용한다. Skill이 없는 환경에서는 이 문서와 공식 문서로 진행한다.
- 공통 규칙 변경은 다른 세 저장소의 같은 문서에도 반영하고 관련 이슈·PR을 연결한다.

## 회원 인증 UI

[패스키 인증 계약](docs/passkey-auth.md)을 따른다. 모드 선택 뒤 바로 로그인 화면에서 패스키를 먼저 제시하고 이메일 로그인과 두 복구 경로를 유지한다.
Access Token은 앱 인스턴스 메모리, Refresh는 HttpOnly 쿠키다. 인증/코드 값은 로그·URL 쿼리·영구 저장소·자동 낭독에 넣지 않는다.
기본 가입은 이메일 확인 + 비밀번호이고 패스키/복구 코드는 선택 설정이다. 확인 전 대기를 만료 오류로 표시하지 않는다. WebAuthn 취소/미지원, 이메일 링크 일회성, 선택 등록·재인증·기존 자격 폐기를 실제 API 및 키보드/axe로 검사한다.

## Code Review Rules

리뷰할 때 [리뷰 운영](docs/engineering/code-review.md)과 변경 도메인의 개발 기준을 읽는다.
보안 경계와 결함 판단은 [SECURITY.md](SECURITY.md)를 함께 따른다.

- 성능 영향과 측정 증거를 [성능 검사 기준](docs/engineering/performance.md)으로 확인한다. 회귀·예산 위반과 미측정 범위를 구분하고 PR에 결과 또는 해당 없음의 근거가 있는지 검토한다.

- 표시·낭독의 종목/가격/asOf 불일치, 이전 요청의 늦은 응답이 현재 종목을 덮어쓰는 경로를 확인한다.
- 키보드·스크린리더로 핵심 조작이 불가능해지는 변경, 색만으로 구분하는 차트, 중지할 수 없는 음성·효과음을 찾는다.
- 클라이언트 값이나 Agent 답변만으로 주문을 완료 표시하거나 사용자 확인 없이 승인 API를 호출하는 변경을 지적한다.
- 변경 코드의 호출자·소비자·테스트까지 확인하고, 발생 조건과 영향이 있는 결함을 근거 줄과 함께 한국어로 설명한다.
- 서식·이름 취향·미구현 후속 기능을 주된 지적으로 쓰지 않는다. 실행하지 않은 검증을 통과했다고 쓰지 않는다.
- 자동 리뷰 결과는 테스트·브랜치 보호·상대 팀원 리뷰를 대체하지 않는다.


## 인증 확인 대상과 비동기 소유권

최종 가입·비밀번호 재설정은 화면에서 확인한 verificationId와 서버의 HttpOnly 확인 상태가 일치해야 한다. 다른 탭의 쿠키/다른 이메일로 자동 전용하거나 ID 없는 요청을 허용하지 않는다. 변경 시 공유 쿠키를 사용하는 두 탭·두 계정으로 실제 통합 검사를 수행한다. [인증 계약](docs/passkey-auth.md)을 따른다.

회원/보안 정보 재조회는 최초 요청과 갱신 뒤 요청 모두 세대를 확인한다. 로그아웃·확정된 갱신 401에서는 회원/보안/Access 상태를 지우고, 이전 세대의 성공·실패가 새 로그인 상태를 복원하거나 지우지 못하게 한다. Docker 인증 검사는 Nginx와 전용 8081/Mailpit 환경을 확인하고 실행한다.

## 결함 재발 방지와 완료 판정

[검증·회귀·CI 기준](docs/engineering/quality-gates.md)을 구현 전과 완료 전에 적용한다. 보호 조건과 실패 순서를 먼저 정하고, 반복 결함은 실제 경계의 회귀 테스트와 CI 실행으로 연결한다. 구현자 가정을 그대로 복제한 mock만으로 다중 탭·동시성·DB·배포를 검증했다고 쓰지 않는다. 수정한 소비자 fixture와 호출자·Docker 프록시도 확인한다.

최종 `check`는 [검증 기준](docs/engineering/quality-gates.md)의 변경 범위별 필수 검사와 실제 결과를 대조한다. skip/only/재시도/continue-on-error로 필수 인증 검사를 통과시키지 않는다. PR에는 검사 환경·명령·대상 버전·개수·미검증 범위를 남기고 전체 검증/보안 무결성을 근거 없이 주장하지 않는다. 팀원 리뷰와 실제 기기 검수는 별도다.

금융 기능은 정합성·무결성·멱등성·신뢰성을 우선한다. 위 검증 기준의 금융 보장 표에 따라 DB 제약·트랜잭션·중복 처리·장애 복구의 실제 보장 범위와 실패 주입 검사를 정한다. 일회 인증·Outbox·Kafka 도입 사실을 종단 멱등성/무손실의 증거로 대신하지 않는다. 미구현 기능과 측정하지 않은 수치는 포트폴리오 실적으로 적지 않는다.

CI는 docs/fast/full로 분류한다. 일반 PR은 정적·단위·타입/빌드까지 빠르게 검사하고 인증·권한·배포·공통 의존성 변경은 실제 통합 검사를 추가한다. main/develop 통합·수동 실행은 전체 E2E/PWA도 검사한다. 로컬에서는 변경 흐름·실패 조건·접근성을 먼저 검증한다. quality가 만든 dist를 같은 실행의 runtime 이미지로 재사용하며 통합 검사를 피하려고 경로 분류를 완화하지 않는다. 최종 check는 계획한 생략만 허용한다.
