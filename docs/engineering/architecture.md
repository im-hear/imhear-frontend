# Frontend 구조·상태 기준

기준일: 2026-12-08. Vue 3·TypeScript·Vue Router·Tailwind를 유지한다. 현재 pages/components/composables/domain/api 구조이며 아래 기능별 구조는 신규 코드와 점진적 이동의 기준이다. 현재 Pinia는 설치되어 있지 않다.

## 목표 구조: 기능별 응집

```text
src/
  app/                    # 앱 초기화·router·전역 provider·layout·스타일
  pages/                  # 라우트 진입 화면, 기능 조합과 페이지 배치
  features/
    market/               # 종목·시세·차트
      api/                # 요청/응답 검증·DTO 변환
      model/              # 타입·순수 규칙·상태
      composables/        # useStockMarket 등 상태/수명 제어
      ui/                 # PriceChart·StockList 등 기능 UI
    trading/              # 계좌 연결·자산·주문 초안·승인
    agent/                # 대화·실행 상태·Tool 결과
    news/                 # 뉴스·공시 목록·상세
    auth/                 # 가입·로그인·복구
    notification/         # 알림·재접속
    accessibility/        # 사용자 설정·음성·키보드/화면읽기 조정
  shared/
    ui/                   # BaseDialog·Button 등 도메인 비종속 UI
    api/                  # HTTP transport·공통 오류 정규화
    lib/                  # 도메인 비종속 순수 함수
    assets/               # 공용 정적 자산
```

- app/pages → features → shared 의존 방향을 기본으로 한다. shared에서 features/pages를 import하지 않는다. 기능끼리는 작은 공개 계약을 사용하고 상대 내부 store/UI를 임의로 참조하지 않는다. 순환 참조와 전체 기능 재수출 barrel을 피한다.
- 폴더는 실제 파일이 생길 때 만든다. 하나의 작은 기능에 api/model/ui를 모두 강제하지 않는다. 파일 수·줄 수 대신 하나의 변경 이유와 테스트 경계를 기준으로 분리한다.
- Page는 route 파라미터와 화면 조합에 집중한다. HTTP 파싱·금융 계산·구독 제어·대화 workflow는 feature api/model/composable로 옮긴다. UI는 typed props/emits로 협력한다.
- shared에는 범용 역할이 분명한 코드만 둔다. PriceChart는 market, 주문 승인 UI는 trading, 음성 조정은 accessibility가 소유한다. 기능 코드를 common/utils로 몰아넣지 않는다.
- 접근성은 모든 feature의 완료 조건이다. accessibility 폴더가 키보드·이름/역할/상태·초점·오류 안내를 대신 보장하지 않는다.

## 상태 소유권과 데이터 접근

| 상태                                                | 소유 위치                                          |
| --------------------------------------------------- | -------------------------------------------------- |
| 모달 열림·입력·선택 등 단일 UI 상태                 | 컴포넌트                                           |
| 요청 취소·시세 구독·재사용 상호작용                 | feature composable, 생성/정리 책임 명시            |
| 여러 화면이 소유하는 세션·접근성 설정·관심목록 상태 | 규모가 커지는 기능에서 Pinia를 기본 선택           |
| 서버 시세·계좌·주문 결과                            | feature API와 단일 조회 상태, 중복 store 복제 금지 |
| 정렬·탭·종목 등 공유 가능한 탐색 조건               | 필요한 경우 route/query, 개인정보 제외             |

- Pinia 도입은 의존성·상태 이전·로그아웃 정리·회귀 테스트를 포함한 기능 PR로 한다. 이번 지침만으로 설치/전환됐다고 쓰지 않는다.
- module-level mutable singleton은 새로 늘리지 않는다. 유지하는 singleton은 소유자·초기화·사용자 전환·dispose 정책을 명시한다. 계좌/대화가 사용자 간 섞이지 않게 한다.
- HTTP는 shared/api transport에서 상태·오류를 정규화하고 feature/api가 응답을 검증·도메인 데이터로 변환한다. 컴포넌트 안에 fetch·증권사 SDK·토큰 처리를 넣지 않는다.
- 실시간 구독과 AbortController/타이머/AudioNode를 명시적으로 해제한다. 라우트 전환·재마운트·로그아웃 뒤 중복 수신과 오래된 응답을 검증한다.
- 서버가 권위 있는 금융 상태를 소유한다. 승인/체결을 낙관적으로 확정하거나 민감 상태를 localStorage/PWA cache에 저장하지 않는다.
- composable은 useXxx, 컴포넌트는 PascalCase, 순수 함수는 동작을 드러내는 이름을 사용한다. 도메인 타입과 외부 DTO를 분리하고 응답을 unknown에서 검증한다.
- Tailwind theme/token과 shared UI variant로 일관성을 유지한다. 금융/접근성 의미를 임의 색·클래스에만 맡기지 않는다.

## 현재 파일의 이동 예와 순서

| 현재                                            | 목표 예                                          |
| ----------------------------------------------- | ------------------------------------------------ |
| components/PriceChart.vue, domain/chartTrend.ts | features/market/ui, features/market/model        |
| api/market.ts, composables/stockMarket.ts       | features/market/api, features/market/composables |
| composables/conversation.ts                     | features/agent/model 또는 composables            |
| composables/preferences.ts, audio.ts            | features/accessibility/model, composables        |
| components/BaseDialog.vue                       | shared/ui                                        |
| router.ts                                       | app/router.ts                                    |

이동은 feature 하나씩 별도 PR로 하고 관련 import·테스트·라우트 lazy import를 함께 수정한다. 기존 E2E selector·URL·키보드 순서·localStorage 설정 버전과 동작을 보존한다. 새 코드를 기존 전역 폴더에 추가해야 하면 사유를 남긴다.

테스트는 가까운 *.test.ts(순수 규칙/composable/UI), e2e(사용자 흐름), 실제 모바일 보조기술 검수로 구분한다. 네트워크 경계 fixture와 오류·취소를 포함한다. [성능 기준](performance.md)과 [예외처리 기준](error-handling.md)을 함께 적용한다.

## 도입 도구와 강제 수단

- 공유 업무 상태는 필요 시 Pinia, 로직/UI는 기존 Vitest, 사용자 흐름은 Playwright, 자동 접근성 회귀는 axe를 사용한다. 자동 검사는 VoiceOver/TalkBack 실제 검수를 대체하지 않는다.
- 폴더 경계가 마련되면 기존 ESLint의 import 제한 등으로 shared의 feature 역참조와 내부 경로 침범을 검사한다. 규칙 도입은 현재 alias와 테스트 경로를 고려해 별도 검증한다.
- 서버 응답 캐시 도구는 중복 요청·무효화 문제가 실제로 생길 때 검토한다. Pinia를 서버 잔고의 영구 원장이나 승인 권한으로 사용하지 않는다.

## 공식 참고

[Vue composable](https://vuejs.org/guide/reusability/composables.html),
[Vue 상태 관리](https://vuejs.org/guide/scaling-up/state-management.html).
[Pinia](https://pinia.vuejs.org/introduction.html).
위 폴더 규격은 Vue의 강제가 아닌 ImHear의 팀 규칙이다.
