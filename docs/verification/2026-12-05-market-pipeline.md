# 시장 파이프라인 연결 검증

관련: frontend #16, backend #5. 읽기 전용 현재가·분봉 API와 종목 상세 연결 범위다.

## 확인한 동작

- 실제 DATA Tick/process_tick/cache 코드로 replay-api-integration namespace를 생성했다. MySQL processing_latest/processing_bars 및 Redis hash payload를 Spring이 읽었다.
- Spring HTTP 계약 검사에서 가격 문자열·원천 시각·오류 상태·Redis 실패/잘못된 payload의 DB 폴백·미래 시각·분봉 집계·조회 범위 제한을 확인했다.
- 외부 인프라 통합 검사에서 Redis 조회 005930, 캐시 없는 000660의 MySQL 폴백, 5분 집계의 O90/C120/거래량3/관측2분을 확인했다.
- HTTP 응답을 mock하지 않은 Edge 모바일 검사에서 Spring→Vite→화면의 120원·09:02 KST와 실제 두 분봉을 확인했다. replay이며 실제 KIS 시세가 아니다.
- HTTP fixture 브라우저 검사에서 API 가격과 낭독 일치·서버 오류 후 재시도·빈 차트·3개월 미지원·320/390px 리플로·접근성을 확인했다.
- 리뷰 지적에 따라 낭독 중 자동 갱신 보류, 주간 날짜 구분, 실패 후 replay 낭독 고지, 결측 구간의 시간축/선 분리를 보완했다. 각각 회귀 테스트를 추가했다.

## 재현

인접한 backend/market-data checkout의 backend/docs/market-api.md를 따라 seed-pipeline-check.py와 PIPELINE_INTEGRATION=true Maven 검사를 실행한다. Spring에 MARKET_PIPELINE_ENABLED=true, MARKET_DATASET=replay-api-integration, MARKET_ALLOW_REPLAY=true 및 로컬 DB/Redis 설정을 주입해 기동한다.

frontend에서 MARKET_API_INTEGRATION=true 환경으로 `npm run test:e2e -- e2e/market-pipeline.spec.ts -g 'real Python'`을 실행하면 실제 HTTP 통합을 재현한다. 나머지 브라우저 검사는 명시적인 API fixture를 사용한다.

## 남은 검증

실제 KIS 장중 수신 전 구간, 실제 iPhone VoiceOver·Android TalkBack, 원격 CI·운영 배포는 이번 로컬 검사로 완료했다고 보지 않는다. API 키·전체 계좌번호는 소스·문서·브라우저에 추가하지 않았다. 뉴스·계좌·주문·Agent 연결은 후속이다.

추가 Docker 이미지 검사는 Docker Desktop 엔진의 `_ping`·containers·version 요청 모두 HTTP 500을 반환해 완료하지 못했다. 이미지/프록시 설정 변경은 코드 검토 대상이며 현재 API 기동 상태·이미지 빌드 성공을 의미하지 않는다. 앞선 MySQL/Redis 통합·모바일 실연결 통과 기록은 엔진 오류 발생 전의 실행 결과다.

## 최종 검사 기록

| 검사                              | 결과                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------ |
| Backend Maven verify              | 기본 11개 통과, 인프라 전용 1개 기본 skip, 실행 JAR 생성                                   |
| Backend 실제 저장소 통합 검사     | PIPELINE_INTEGRATION=true에서 별도 1개 통과                                                |
| Frontend Vitest                   | 46개 통과                                                                                  |
| 타입·Vite build·ESLint·Prettier   | 통과                                                                                       |
| 전체 Edge 브라우저 회귀           | 53개 중 51개 통과, 실연결 전용 1개 기본 skip, 기존 접근성 차트 fixture 미연결 1개 실패     |
| fixture 수정 후 접근성 재검사     | 해당 파일 8개 모두 통과. 나머지 44개를 포함해 일반 브라우저 시나리오 52개의 통과 근거 확보 |
| HTTP mock 없는 실제 모바일 실연결 | 별도 1개 통과. Python 집계·실제 MySQL/Redis·Spring·Vite 경로                               |

마지막 변경은 기존 접근성 브라우저 검사에 명시적인 시세 API fixture를 연결한 것이다. 단일 전체 실행이 53개 모두 통과했다고 기록하지 않는다.
