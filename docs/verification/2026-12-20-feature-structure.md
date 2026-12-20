# 기능별 폴더 구조 정리 검증

이슈 #45, 비교 기준 develop `2607713`. Node 26.13.1·npm 11.20.0·Windows에서 확인했다.

## 변경 경계

- `app/router`·`views/*View.vue`·`assets/styles`와 기능별 components/composables/stores/utils/types로 이동했다. 전역 api/domain/composables/shared와 feature model/ui를 합쳤다.
- 종목 타입·목록, 뉴스 예시, 주문 계산을 각각 stock·news·trading으로 분리했다. 함수와 데이터 내용은 보존했다.
- 단위 테스트와 fixture, Playwright를 `tests` 아래로 이동했다. 요청 URL·라우트·쿠키/토큰·설정 저장 키·공개 자산 URL·PWA 캐시 정책은 변경하지 않았다. 의존성·lockfile·Docker/Nginx는 변경하지 않았다.
- 인증·공통 모듈의 CI full 검사와 인증 최소 15개·다중 탭 2개를 유지했다. ESLint로 공통 코드→기능/화면/앱 및 기능→화면/앱의 역참조를 제한한다.

## 확인한 결과

| 검사                                   | 결과                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| 변경 전 단위                           | 37파일242통과, 기존2파일2테스트생략                                                          |
| 변경 후 `npm test`                     | 38파일242통과, 기존2파일2테스트생략. 주문 계산 검사를 소유 기능 파일로 분리해 파일만1개 증가 |
| `npm run lint`, `npm run format:check` | 통과                                                                                         |
| `npm run build`                        | 타입 검사·프로덕션 빌드·PWA 생성 통과                                                        |
| `python .github/test_ci_scope.py`      | 6개 통과, 실패/생략/취소 조합과 Git 이동·삭제 확인                                           |
| `npm run test:ci-tools`                | 4개 통과                                                                                     |
| ESLint 경계 합성 사례                  | 역참조 거절/정상 의존 허용7개 확인                                                           |
| 인증 Docker/다중 탭 test discovery     | 각각15개·2개 발견, 실제 실행도15+2전부 통과                                                  |
| Node 차트 낭독 도구                    | `node tools/benchmarks/candle-narration.ts` 직접 실행 성공                                   |
| PWA                                    | `npx playwright test --config playwright.pwa.config.ts --max-failures=1`, 7개 통과           |

앱 E2E는 기존 로컬 서버와 섞이지 않도록 격리 설정으로 5185 포트에서 실행한다. 최종158개 중157개 통과·기존 실제 시세 파이프라인 환경 검사1개 생략으로 종료했다(11.1분, 재시도0). 표준 실행은 `npm run test:e2e`이며 이번에는 포트와 결과 디렉터리만 격리한 로컬 설정을 사용했다. 기존135개에서24개 화면·폭 조합을 독립 검사로 분리해23개 증가한 것이며 검증 조건은 같다. 초기 검사에서 화면 준비 전 evaluateAll과 여러 페이지 탐색의 누적 제한 시간을 확인했다. 기대값/제한/재시도는 유지하고 버튼 개수·제목 준비 대기, 페이지와 폭별 테스트 분리로 보완했다. 기본 Windows 샌드박스에서는 Edge가 즉시 종료되어 격리 프로필의 외부 실행으로 재검증했다. 실제 화면 결함과 구분한다.

## 실제 Docker 인증

사용자 Docker 기동 후 동일한 dist로 Nginx ci-runtime 이미지를 조립했다. Frontend 코드 dd45d3f와 CI가 고정한 Backend 994ddd7의 SHA label을 확인하고 고정 이미지 ID로 실행했다. 실행 시 프런트의 추가 수정은 검사/검증 문서였고 배포 소스는 해당 커밋과 같다.

기존18035 Mailpit과 DB를 보존하고18036·임시 MySQL/Redis/Mailpit·Spring·Nginx로 검증했다. 인증/대비/가입/복구/프록시15개와 두 탭 대상 바꾸기 방지2개가 모두 통과했다. 실행 요약 status=passed,15/15와2/2이며128108ms였다. Backend 이미지 생성의 Maven verify는325개 중253통과·환경72생략이다. 이를 전체 DB 통합325통과로 표시하지 않는다. 실행 도구가 추적한 임시 컨테이너·키 볼륨·네트워크, 전용 이미지 태그와 Backend 테스트 작업 트리는 정리했다.

## 배포 번들 전후 비교

같은 의존성·빌드 모드에서 dist/assets의 모든 JS/CSS를 한 번씩 집계하고 Python gzip 기본 압축으로 비교했다. 런타임 지연 개선을 측정한 결과가 아니다.

| 지표                  |  변경 전 |  변경 후 |
| --------------------- | -------: | -------: |
| 전체 JS/CSS 원본      | 378,888B | 379,000B |
| 전체 JS/CSS gzip 합계 | 138,694B | 138,744B |
| 초기 index JS 원본    | 161,958B | 161,958B |
| 초기 index JS gzip    |  59,605B |  59,604B |
| 공통 CSS 원본         |  58,532B |  58,532B |

역할 분리에 따른 chunk 경로·이름 변경과1개 추가가 있으며 gzip 합계 차이는50B다. 성능 향상이나 사용자 INP를 주장하지 않는다.

## 미검증 범위

- 실제 금융 서버·증권사·운영 환경, iOS VoiceOver·Android TalkBack 및 기기 인증은 실행하지 않았다. 브라우저 검사는 합성 응답과 에뮬레이션이며 실기기 검수를 대체하지 않는다.
