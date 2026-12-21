# 종목 상세 키움 시세 연동 · FE #30

## 사용자 흐름과 계약

두 홈 목록은 `/stocks/:symbol`의 공통 StockView로 이동한다. 최초 현재가는 Spring REST로 조회하고 키움 dataset을 확인한 뒤 같은 origin의 `/api/v1/quotes/{symbol}/stream`을 연다. `snapshot`과 `quote.updated`는 별도 DTO로 검증한다. REST의 eventId/policyVersion/previousClose를 SSE에 만들어 넣지 않는다.

- `src/features/stock/api/market.api.ts`: KIS 호환을 유지한 키움 REST/분봉/SSE 검증.
- `src/features/stock/api/quoteStream.ts`: 연결 하나의 수명·초기화·제한 재시도.
- `src/features/stock/utils/quoteState.ts`: dataset/symbol 경계·문자열 orderKey·시세 지연 판단.
- `src/features/stock/composables/useStockMarket.ts`: 화면 수명, REST/SSE 경쟁, 분봉 조회 및 음성 스냅샷.

당시 키움 연동은 새 파일만 기능 폴더에 배치하는 점진 전환이었다. 현재 #45에서는 기존 API/composable도 위 `features/stock` 경로로 모았으며, REST/SSE 검증과 화면 수명 계약은 유지한다.

같은 dataset/symbol의 36자리 orderKey를 문자열로 비교한다. 중복·과거 이벤트와 늦은 REST 응답은 최신 시세를 덮지 않는다. 같은 순서의 가격·원천 ID·시각 충돌은 자동 재시도를 중단한다. 키움 REST 보완 시세는 원천 시각/정렬 키가 없어 미검증 상태로 표시하며 이미 받은 ordered tick을 덮지 않는다. 누적량이 없는 기존 KIS tick은 원천/수신 시각을 비교하여 호환한다.

## 전일 종가와 등락 정보 (#57)

일반 현재가와 DB 스냅샷에서 `previousCloseStatus`가 `AVAILABLE`이면 전일 종가와 기준일, 금액·등락률·방향의 일치 여부를 검사한다. 직전 거래일 판단은 서버가 담당한다. 화면에서는 기준일이 체결일(KST)보다 앞선 날짜인지 확인한다. 샘플이나 체결 시각이 없는 조회가에 실제 종가를 붙이지 않는다.

- SSE의 체결가에는 같은 종목·데이터셋·거래일에서 검증한 종가만 사용한다. 원 단위 차이로 방향을 판정하고, 등락률은 정수 연산으로 소수점 둘째 자리까지 HALF_UP 반올림한다. 0.00%여도 금액이 다르면 보합이 아니다.
- 거래일 변경 시 이전 종가를 지운다. 거래일 변경과 스트림 재연결 때 `GET /api/v1/quotes/{symbol}/snapshot`으로 복구한다. 같은 날의 DB 가격이 더 오래됐으면 최신 체결가에 기준가만 적용한다.
- 종가 미등록·검증 실패·조회 장애·비교 불가 상태에서도 현재가를 유지한다. 현재가 읽기와 화면은 동일한 시세를 사용하고 매 체결마다 자동으로 낭독하지 않는다.

## 화면·음성·차트

연결 중/연결됨/재연결 중/복구 실패는 시세 fresh/stale/future/sample/unverified와 별개다. 시세가 오지 않아도 1초마다 asOf/maxAgeSeconds로 지연을 표시한다. heartbeat는 새 시세로 취급하지 않는다. 새로운 체결을 반영하는 순간에도 현재 시각을 읽어 1초 타이머보다 늦은 정상 체결을 미래 데이터로 오인하지 않는다.

자체 음성 재생 중 표시 가격/기준 시각은 유지하고 최신 수신 한 건만 보류한다. 음성이 끝나면 최신 값을 적용한다. 첫 차트는 초기 안내 중에도 표시할 수 있으며 이미 표시된 차트의 갱신은 음성이 끝날 때 반영한다. 동일 가격 이벤트도 기준 시각과 순서는 갱신하지만 변화음을 내지 않는다. 같은 JS 밀리초의 다른 체결도 orderKey로 구분한다. 화면의 상태 문구만 live announcement이며 가격·시각을 매 tick 전체 낭독하지 않는다.

분봉은 기존 1일/1분, 1주/60분 조회를 유지하며 보이는 화면에서 5초 간격으로 따로 조회한다. 현재가 tick으로 봉을 만들지 않는다. 키움 현재가 정상 경로에는 5초 quote polling을 중복 실행하지 않는다. KIS와 초기 REST 조회 실패 경로는 기존 polling을 유지한다.

3개월을 선택하면 키움 실수집 데이터셋에서 `GET /api/v1/charts/{symbol}?interval=DAY&start=YYYY-MM-DD&end=YYYY-MM-DD`로 KRX 비수정 일봉을 조회한다. 한국 날짜 기준 3개월 전 같은 날부터 오늘까지 포함하며 해당 일이 없으면 그 달의 마지막 날을 사용한다. 분봉과 달리 5초마다 재조회하지 않는다. 표와 음성에서는 거래일로 구분하고 미수집 구간은 채우지 않는다. 일봉이 없거나 응답 검증이 실패하면 각각 빈 상태와 오류를 표시한다.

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
FE_MARKET_BENCHMARK=1 npx vitest run tests/unit/features/stock/utils/quotePerformance.test.ts --silent=false
```

실제 키움 신규 수신, 실기기 VoiceOver/TalkBack, 운영 LB/장시간·다중 사용자 부하 검증은 별도 수행 대상이다. 실제 BE를 켜지 않은 일부 기존 E2E에서 proxy ECONNREFUSED 로그가 발생할 수 있으며, 합성 API 테스트와 실연동 테스트를 구분한다.

## 선택 시점 기본·상세 낭독 (#36)

`선택 시점 읽기`는 최초부터 종목명·긴 상태 설명 없이 시각·종가만 짧게 읽는다.
예: `오전 10시 20분, 잠정 종가 칠만 이천이백 원.`
예시 데이터에는 `예시`, 지연/조회 실패에는 짧은 상태 안내를 유지한다.
오늘이 아닌 봉과 날짜를 넘나드는 탐색은 날짜를 포함하여 다른 날의 가격을 혼동하지 않게 한다.

`상세 읽기`는 종목·날짜·한국 시간·봉 구간·이력 완전성·OHLC·거래량을 제공한다.
금액과 수량은 한국어 숫자와 원/주 단위를 사용한다. 이전 선택 대비 등락은 이번 사용자 결정으로 기본 읽기에서 제외했다. 외부 Notion 명세는 자동으로 수정하지 않았다.

- 현재 API는 모든 봉을 provisional, coverage를 unknown으로 제공한다. 과거 봉을 확정으로 추정하지 않는다.
- 브라우저 시각이 봉 시작~종료 사이인 잠정 봉은 `집계 중, 현재까지 종가`로 읽는다. 봉의 확정 판정이 아니다.
- 낭독 문자열은 클릭 시 선택한 데이터로 만들며 기존 composable은 재생 중 차트/현재가 갱신 반영을 보류한다.
- 선택 시점/상세 낭독 중 이전·다음 버튼을 누르면 같은 방식으로 새 봉을 읽는다. 중지·완료 후 또는 다른 음성 재생 중이면 자동으로 읽지 않는다. 드래그/슬라이더는 기존 중지·효과음 동작이다.
- 데이터 직접 변경·종목/간격 변경·화면 이탈 시 낭독을 취소한다. 날짜 문맥은 끝까지 재생한 낭독만 기억한다.

## 현재가 짧게 읽기 및 자동 갱신

종목 상세의 현재가 버튼은 `compactMarketQuoteNarration`을 사용한다.
예를 들어 전일 종가가 70,000원이고 현재가가 71,000원이면 `삼성전자, 칠만 천 원. 오전 10시 20분 기준. 전일 대비 천 원, 1.43퍼센트 상승했습니다.`로 읽는다.
지연/미래 시각/갱신 실패/예시 여부는 짧게 남기며 오늘이 아니면 날짜를 포함한다.
REST 보완 조회는 `조회 가격 … 체결 기준 시각 미제공`으로 구분하고 수신 시각을 체결 시각으로 대체하지 않는다.
현재가 버튼과 긴 시세 안내 모두 같은 등락 문구를 사용한다. 종가가 없으면 비교할 수 없는 이유를 읽는다.

키움 현재가는 SSE 자동 수신, 분봉은 보이는 화면에서 5초 간격 조회다. 음성 재생 중에는 갱신 반영/분봉 폴링을 보류한다. `시세 다시 확인`은 수동 REST 재조회이며 상태 초기화나 자동 갱신 활성화 버튼이 아니다. SSE는 제한 재시도 후 실패 상태가 될 수 있으며, 별도의 실시간 재연결 버튼이 연결을 다시 만든다.

## #36 검증

`npm run dev:mock`으로 5174 종목 상세에서 기본·상세·현재가 읽기, 재생 중 이전/다음, 중지, 날짜/종목/기간 변경을 비교한다.

- 단위: 112개 통과·선택 성능 테스트 1개 제외. 기본/상세 문장, 한국 날짜, 금액, 상태, 완료/실패/취소, 봉 이동 및 스냅샷 회귀.
- 관련 Chromium E2E: 13개 통과·실제 파이프라인 테스트 1개 제외. 320/390px 가로 넘침, 오디오 피드백, 시세/Agent 회귀. 실행 중인 5174 목업을 임시 Playwright 설정으로 재사용했다.
- lint·타입·빌드·변경 파일 포맷 검사. 브라우저 SpeechSynthesis 대역 검증이며 실제 음질·발화 시간 검증은 아니다.
- 실제 키움 전체 연결 및 모바일 실제 음성 엔진·VoiceOver·TalkBack 청취는 수행하지 않았다.

문장 생성 비교: `node tools/benchmarks/candle-narration.ts`.
기준 #30 `1e7672c` 문장과 동일 삼성전자 가상 봉을 사용한다. 5회 워밍업 후 30배치×100회, 측정은 배치 평균 1회 비용이다. 문자열 길이는 실제 발화 시간을 의미하지 않는다. 최초/반복 모두 28자이며 기존 전체 낭독은 118자다. 상세는 138자로 정보량을 유지한다.

## 명세와 현재 차트 범위

Notion CHART-001은 1일·1주·3개월 기간, CHART-002는 조회 기간과 봉 간격의 분리를 요구한다. 특정 분 간격 선택 목록은 명시하지 않는다. 현재는 1일→1분, 1주→60분, 3개월→일봉으로 조회한다. 봉 간격을 직접 선택하는 기능은 지원하지 않는다.

- [기간](https://app.notion.com/p/cdcccb8b8c158362967401815aedc6eb)
- [봉 간격](https://app.notion.com/p/1a6ccb8b8c1582938f93812d55457952)
- [요구사항](https://app.notion.com/p/425ccb8b8c158013a8ade16180c9a956)

2026-12-11 축약 후 측정: 문장 생성 p95(배치 평균)는 기존 0.0832ms, 기본 최초 0.0160ms, 반복 0.0245ms, 상세 0.0153ms. min/max는 기존 0.0660/0.0841ms, 최초 0.0056/0.0188ms, 반복 0.0055/0.0306ms, 상세 0.0062/0.0166ms다. Node v26.13.1 로컬 측정이며 실제 발화/입력 지연으로 해석하지 않는다. 직전 커밋 대비 StockPage gzip 10.12→9.69kB, index 56.39→56.38kB. 신규 네트워크 요청이나 타이머는 없다.
