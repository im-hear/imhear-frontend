# 종목 상세 키움 시세 연동 · FE #30

## 사용자 흐름과 계약

두 홈 목록은 `/stocks/:symbol`의 공통 StockPage로 이동한다. 최초 현재가는 Spring REST로 조회하고 키움 dataset을 확인한 뒤 같은 origin의 `/api/v1/quotes/{symbol}/stream`을 연다. `snapshot`과 `quote.updated`는 별도 DTO로 검증한다. REST의 eventId/policyVersion/previousClose를 SSE에 만들어 넣지 않는다.

- `src/api/market.ts`: KIS 호환을 유지한 키움 REST/분봉/SSE 검증.
- `src/features/market/api/quoteStream.ts`: 연결 하나의 수명·초기화·제한 재시도.
- `src/features/market/model/quoteState.ts`: dataset/symbol 경계·문자열 orderKey·시세 지연 판단.
- `src/composables/stockMarket.ts`: 화면 수명, REST/SSE 경쟁, 분봉 조회 및 음성 스냅샷.

새 파일은 기능 폴더에 배치했고 기존 API/composable의 전체 이동은 하지 않았다. 응답을 검증하는 경계와 호출자 변경을 한 이슈에서 추적하기 위한 점진 전환이다.

같은 dataset/symbol의 36자리 orderKey를 문자열로 비교한다. 중복·과거 이벤트와 늦은 REST 응답은 최신 시세를 덮지 않는다. 같은 순서의 가격·원천 ID·시각 충돌은 자동 재시도를 중단한다. 키움 REST 보완 시세는 원천 시각/정렬 키가 없어 미검증 상태로 표시하며 이미 받은 ordered tick을 덮지 않는다. 누적량이 없는 기존 KIS tick은 원천/수신 시각을 비교하여 호환한다.

## 화면·음성·차트

연결 중/연결됨/재연결 중/복구 실패는 시세 fresh/stale/future/sample/unverified와 별개다. 시세가 오지 않아도 1초마다 asOf/maxAgeSeconds로 지연을 표시한다. heartbeat는 새 시세로 취급하지 않는다. 새로운 체결을 반영하는 순간에도 현재 시각을 읽어 1초 타이머보다 늦은 정상 체결을 미래 데이터로 오인하지 않는다.

자체 음성 재생 중 표시 가격/기준 시각은 유지하고 최신 수신 한 건만 보류한다. 음성이 끝나면 최신 값을 적용한다. 첫 차트는 초기 안내 중에도 표시할 수 있으며 이미 표시된 차트의 갱신은 음성이 끝날 때 반영한다. 동일 가격 이벤트도 기준 시각과 순서는 갱신하지만 변화음을 내지 않는다. 같은 JS 밀리초의 다른 체결도 orderKey로 구분한다. 화면의 상태 문구만 live announcement이며 가격·시각을 매 tick 전체 낭독하지 않는다.

분봉은 기존 1일/1분, 1주/60분 조회를 유지하며 보이는 화면에서 5초 간격으로 따로 조회한다. 현재가 tick으로 봉을 만들지 않는다. 3개월은 기존 미지원 안내를 유지한다. 키움 현재가 정상 경로에는 5초 quote polling을 중복 실행하지 않는다. KIS와 초기 REST 조회 실패 경로는 기존 polling을 유지한다.

## 재연결·실패 정책

- Native EventSource 자동 재연결을 close로 중지하고 이 모듈만 재연결한다.
- 최대 5회, 지수 대기 1–30초 + 0–500ms jitter, 연속 실패 창 120초. 초기 snapshot 대기는 15초다.
- 유효 snapshot 이후 30초 이상 연결이 유지돼야 실패 예산을 초기화한다. 짧게 연결·종료를 반복한다고 무한 재시도하지 않는다.
- 잘못된 데이터·순서 충돌·retryable=false는 자동 재시도하지 않는다. 복구 실패 상태에서 `실시간 다시 연결`로 수동 재시도한다.
- EventSource는 시작 전 HTTP 오류 body/status를 직접 제공하지 않는다. 해당 경우 일반 연결 실패/제한 재시도를 표시하며 진단은 Network 또는 curl로 한다. REST의 데이터 없음은 별도 표시한다.
- 재연결은 최신 snapshot 복구다. Last-Event-ID 기반 중간 체결 전체 재생은 하지 않는다. 종목 변경/화면 이탈 시 요청·타이머·SSE를 정리하고 이전 callback을 무효화한다.

## 실행

BE develop의 #16–18을 먼저 적용한다. DATA mysql/redis/kafka 및 수집·processing·outbox, BE 조회 연결과 별도 이벤트 DB/consumer group을 준비한다. BE의 MARKET_PIPELINE_ENABLED, QUOTE_EVENTS_ENABLED, QUOTE_STREAM_ENABLED를 활성화하고 MARKET_DATASET을 DATA와 일치시킨다. Spring은 `.env`를 자동 로드하지 않으므로 실행 환경에 주입한다.

```sh
# BE: snapshot 이후 새 시세가 들어오면 quote.updated. 시세가 없으면 heartbeat만 가능.
curl -N -i http://localhost:8080/api/v1/quotes/005930/stream
# FE
npm ci
npm run dev
```

FE는 기본 Vite `/api/` proxy로 BE 8080에 연결한다. 별도 주소는 서버 전용 MARKET_API_TARGET을 사용한다. 증권사 키를 브라우저에 넣지 않는다. REST 시세만 있고 tick snapshot이 없다면 BE는 STREAM_SNAPSHOT_UNORDERED를 반환한다. 기존 REST 표시는 유지하지만 SSE 연결 성공으로 표시하지 않는다.

Docker nginx는 stream 경로를 일반 quotes 경로보다 먼저 매칭한다. buffering/cache/gzip을 끄고 read timeout 45초를 사용한다(BE 기본 heartbeat 15초). BE heartbeat를 바꾸면 함께 검토한다. Compose의 사용자 정의 네트워크와 단일 SSE gateway 라우팅을 사용한다. BE 이벤트 schema당 gateway 1개라는 제한은 변경하지 않았다.

## 검증 기록 · 2026-12-10

Node 26.13.1 / npm 11.20.0 / macOS arm64. 비밀 없는 합성 시세로 검증했다.

| 검사                                                    | 결과                                                                                         |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `FE_MARKET_BENCHMARK=1 npm test -- --silent=false`      | 97 통과 (일반 실행은 성능 1개 제외)                                                          |
| `npm run lint`, `npm run format:check`, `npm run build` | 통과                                                                                         |
| `npx playwright test`                                   | 84 통과·1 건너뜀(실제 DATA/Spring fixture 필요)                                              |
| `npx playwright test --config playwright.pwa.config.ts` | 6 통과                                                                                       |
| Docker build / nginx -t                                 | 통과                                                                                         |
| Docker nginx → 로컬 합성 SSE                            | HTTP200, 첫 snapshot 0.013초, heartbeat 15.016초. 종료 전 전달·기본 heartbeat 이상 유지 확인 |

새 브라우저 테스트는 실제 HTTP fixture server와 Chromium EventSource로 두 홈 경로·새 가격·재연결 snapshot·구독 해제를 검사한다. 실제 키움→DATA→BE→화면 전체 연결을 검증한 것으로 해석하지 않는다. 단위 테스트는 늦은 REST/다른 종목 응답, 정렬 충돌, 시간 경계, 음성 유지, 제한 재시도와 취소를 포함한다.

독립 리뷰에서 밀리초 체결의 잘못된 future 판정과 nullable KIS orderKey 호환을 발견해 RED→GREEN으로 수정했다. 브라우저 회귀의 최초 음성 안내 중 첫 차트 누락도 재현 후 수정했다. 이전 차트 오류가 미지원 기간에 남는 문제는 사용자가 불필요한 재시도를 하게 하는 회귀로 판단하여 함께 수정했다.

### 성능

기준 1339ced와 같은 로컬 build 비교: StockPage gzip **7.71 → 9.18kB**, 앱 index **56.35 → 56.35kB**. 초기 HTML/전체 사용자 INP 개선을 주장하지 않는다.

200건 warmup 이후 같은 종목 1,000건 × 3회 JSON 파싱·검증·최신값 적용을 측정했다. 최종 단위 측정 p95 **0.00250 / 0.00217 / 0.00204ms**, 제안한 로컬 5ms 예산 이내다. 브라우저 렌더링·네트워크·DB 지연·운영 처리량은 제외한다. 보류 상태는 최신 한 건이며 홈→상세→목록 탐색 테스트에서 열린 상세 SSE가 1→0으로 정리되는지 확인한다.

```sh
FE_MARKET_BENCHMARK=1 npx vitest run src/features/market/model/quotePerformance.test.ts --silent=false
```

실제 키움 신규 수신, 실기기 VoiceOver/TalkBack, 운영 LB/장시간·다중 사용자 부하 검증은 별도 수행 대상이다. 실제 BE를 켜지 않은 일부 기존 E2E에서 proxy ECONNREFUSED 로그가 발생할 수 있으며, 합성 API 테스트와 실연동 테스트를 구분한다.

## 선택 시점 기본·상세 낭독 (#36)

`선택 시점 읽기`는 시각·종가, `상세 읽기`는 종목·날짜·봉 구간·OHLC·거래량을 읽는다.
한국 시간으로 날짜와 오전/오후를 구성하며 금액·수량은 한국어 숫자와 원/주 단위를 사용한다.
예: `오전 10시 20분, 잠정 종가 칠만 이천이백 원.`

- 최초 낭독과 종목·한국 날짜·봉 간격·데이터 상태 변경 시 종목/날짜/상태를 안내한다.
- 완료된 낭독만 문맥으로 기억한다. 취소·오류·미지원 또는 취소 후 늦은 완료 이벤트는 설명을 생략하는 근거가 되지 않는다.
- 같은 문맥에서 반복하면 긴 설명을 줄이되 예시/잠정/확정 여부 미확인 표시는 유지한다. 상세 읽기는 항상 전체 문맥을 제공한다.
- 현재 API의 모든 봉은 `provisional`, 이력 coverage는 `unknown`이다. 과거 구간도 확정 봉으로 바꾸지 않는다. 현재 시각이 봉 시작~종료 사이인 잠정 봉은 `집계 중, 현재까지 종가`로 읽는다. 브라우저 시계에 기반한 구간 표현이며 봉의 확정 판정이 아니다.
- 현재가의 stale 상태는 `현재가 수신 지연`이라고 구분한다. 차트 조회 실패 시 기존 차트가 남아 있으면 조회 오류를 안내한다.
- 낭독 문자열은 클릭 시 선택한 봉의 복사본으로 만든다. 기존 시세 composable은 낭독 중 차트/현재가 갱신을 보류한다. 컴포넌트에 선택 데이터 변경이 직접 전달되면 낭독을 취소한다.
- 선택 시점/상세 낭독이 재생 중일 때 이전·다음 봉 버튼을 누르면 기존 낭독을 취소하고 같은 읽기 방식으로 새 봉을 즉시 읽는다. 중지·완료 후 또는 다른 음성이 재생 중이면 자동으로 읽지 않는다. 드래그/슬라이더 탐색은 기존 중지·효과음 동작을 유지한다.
- 상태 전환·종목/간격 변경·화면 이탈은 낭독을 중지하고 필요한 문맥을 초기화한다.

원래 CHART-009 및 #33의 후속 설명에 있던 이전 선택 대비 등락은 이번 사용자 결정에 따라 기본 낭독에서 제외했다. 기본은 시각·종가, 상세는 OHLCV이며 구간 음향 재생은 별도 이슈다. 외부 Notion 명세는 자동으로 수정하지 않았다.

검증 시 `npm run dev:mock`으로 종목 상세를 열어 기본 읽기를 끝까지 듣고 다시 읽기, 상세 읽기, 중도 중지, 다른 날짜·종목·기간 선택을 비교한다. 목업 및 실제 데이터 상태 표시를 함께 확인한다.

### #36 검증 범위

2026-12-11: 단위 107개 통과·선택 실행 성능 테스트 1개 제외, 관련 Chromium E2E 12개 통과·실제 파이프라인 테스트 1개 제외. lint(경고 없음)·타입 검사·변경 파일 포맷·빌드 통과. 기존 목업 서버(5174)를 재사용하는 임시 Playwright 설정으로 검증했다. 초기 실행은 Vite 중복 서버 잠금 및 macOS 샌드박스의 Chromium 실행 제한으로 실패했고, 기존 서버 재사용 및 허용된 브라우저 실행으로 해결했다.

- 단위: 한국 날짜 경계, 금액·수량, 기본/상세 분리, 예시·잠정·집계 중·지연 상태, 완료/취소/실패 문맥, 변경 데이터·종목·기간·해제 시 중지.
- Chromium E2E: 기존 음성 피드백/차트/시세 회귀 및 기본·상세 버튼, 320/390px 가로 넘침 검사. SpeechSynthesis는 브라우저 경계 대역으로 검증하므로 실제 음질·발화 시간 검증이 아니다.
- 실제 키움 전체 연결과 모바일 실제 음성 엔진·VoiceOver·TalkBack 청취는 이번 작업에서 수행하지 않았다.

문장 생성 비교: `node tools/benchmarks/candle-narration.ts`.
기준 #30 `1e7672c`의 문장 생성식을 동일 삼성전자 가상 봉으로 비교한다. Node 로컬, 5회 워밍업 후 30배치×100회, 시간은 배치 평균 1회 비용이다.
첫 측정 p95는 기존 0.0834ms, 최초 기본 0.0215ms, 반복 기본 0.0116ms, 상세 0.0194ms였다. 기존 min/max는 0.0602/0.1978ms, 반복 기본은 0.0042/0.0117ms로 환경 편차가 있다. 사용자 INP나 실제 발화 시간으로 해석하지 않는다.
문장 길이는 기존 118자 → 최초 기본 83자 / 반복 기본 28자이며 상세는 138자다.
프로덕션 StockPage gzip은 기존 9.18kB → 10.07kB, 공통 index는 56.35kB → 56.37kB로 증가했다. 새 의존성이나 요청·타이머는 추가하지 않았다.

#36 후속 봉 이동 낭독: 전체 단위 108개 통과·1개 제외, 음성 피드백 E2E 5개 통과, lint·타입 검사·빌드 통과. 낭독 소유권을 확인하는 상수 시간 검사와 기존 문장 생성만 사용하며 타이머/요청은 추가하지 않았다. StockPage gzip 10.12kB, index gzip 56.39kB. 실제 기기 음성 전환 지연은 미측정이다.
