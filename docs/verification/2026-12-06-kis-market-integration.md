# 실제 KIS 현재가·분봉 연결 검증

작업: 2026-12-05~06 KST. 작성자: 이종혁.

## 검증한 흐름

KIS paper REST 조회 → DATA 전용 MySQL 테이블 → Spring 8080 → Vite 프록시 → 종목 상세.
기존 WebSocket·Kafka·MySQL/Redis 체결 경로도 실행했으나 실제 장중 체결 수신 검증과 구분한다.

- 삼성전자(005930): 확인 당시 190,900원, 제공자 분봉 30개.
- SK하이닉스(000660): 확인 당시 1,268,000원, 제공자 분봉 30개.
- 두 종목 모두 live-paper / sample=false. 기록된 가격이 이후에도 최신임을 뜻하지 않는다.
- REST 현재가는 체결 시각이 없어 asOf=null / status=unverified이며, 화면·음성에서 조회 시각과 구분한다.
- 차트는 chartAsOf로 범위를 정하고 원천 날짜를 보존한다. 확인한 분봉은 2026-12-04 데이터다.
- 390px·1440px에서 가격, 차트, 데이터 표를 확인했으며 Swagger Try it out의 현재가·분봉은 모두 200이었다.
- 실제 API 브라우저 확인에는 network fixture를 사용하지 않았다.

## 검증 결과

| 검사                                                     | 결과                                                |
| -------------------------------------------------------- | --------------------------------------------------- |
| ESLint / Prettier / TypeScript / Vite build              | 통과                                                |
| Vitest 전체                                              | 49 passed                                           |
| Playwright 전체                                          | 52 passed, 1 skipped                                |
| 기본 제외 E2E                                            | 별도 replay 서버를 요구하는 선택적 통합 검사        |
| 실제 KIS 두 종목 + Swagger + 모바일·데스크톱 수동 자동화 | 통과 · 기본 fixture E2E와 별도 실행                 |
| Spring 실제 MySQL/Redis 포함 테스트                      | 16 passed                                           |
| DATA pytest                                              | 28 passed, 8 skipped · 기본 인프라 조건부 검사 제외 |

실제 마이크·운영 스크린리더·장중 체결·부하·장기 운영은 별도 확인이 필요하다.

## 화면

### 모바일 삼성전자

![실제 KIS 조회 결과와 분봉을 표시하는 모바일 종목 상세](kis-mobile-005930.png)

### 데스크톱 SK하이닉스

![실제 KIS 조회 결과와 분봉 데이터 표를 표시하는 데스크톱 종목 상세](kis-desktop.png)
