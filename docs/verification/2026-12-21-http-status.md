# HTTP 본문 수신 실패와 인증 상태 보존

## 변경 범위

- PR #53, 이슈 #52, `refactor/#52-axios-transport`. 리뷰 기준 `4165318`, 최종 구현 `f737ef58c1c4017e5b4df3b8864c7af395371c92`.
- Windows·Node 26.13.1·npm 11.20.0·Axios 1.22.0·Edge에서 검사했다. 선행 Pinia PR #49의 별도 오디오 변경은 이번 브랜치에 추가하지 않았다.
- 비공개 단일 `env.fetch` decorator가 실제 fetch 응답 직후 요청별 콜백으로 status를 확보한다. 콜백 옵션은 native fetch 전에 제거한다. Axios text adapter가 본문 수신·15초 제한·취소·정리를 계속 담당한다.
- 헤더 이후 본문 단절은 `INVALID_RESPONSE(status)`, 시간 초과는 `REQUEST_TIMEOUT(status)`, 명시적 취소는 `REQUEST_CANCELLED(status)`다. 헤더 전 네트워크 실패에는 status를 만들지 않는다. AxiosError/config/요청 원문은 노출하지 않는다.
- 인증 소유자는 기존 single-flight·세대 검사를 유지한다. 일반 401은 갱신/확정 만료 초기화로 연결하고 명시적 취소 401은 갱신 대상으로 취급하지 않는다. 자동 쓰기 재시도는 추가하지 않는다.

## 재현과 설계 검증

1. 기존 코드에서 transport 9개와 실제 API/세션 경계 5개가 실패했다. 401 헤더 후 본문 실패의 status 유실과 인증 갱신·초기화 누락을 확인했다. 기존 코드의 timeout 코드 검사만으로는 이 계약을 검증하지 못했다.
2. stream 대안은 관련 단위 38개가 통과했지만 기존 브라우저 로그아웃 재시도에서 실패했다. Edge의 빈 204가 빈 stream으로 표현되는 경우 Axios가 `new Response(stream, {status: 204})`를 구성하며 예외를 던졌다. 별도 합성 요청으로 재현한 뒤 text 방식을 유지했다.
3. 요청마다 새 `env.fetch`를 만들면 Axios 1.22의 adapter 환경 캐시가 함수별 환경을 보관한다. 하나의 decorator와 요청별 콜백을 사용하며 전역 status·요청 레지스트리는 추가하지 않았다.
4. 초기 로컬 브라우저 출력 디렉터리는 Vite 감시 중 Windows EBUSY도 발생했다. 출력만 임시 폴더로 옮겨 위 204 실패를 독립 재현하고, 최종 12개를 같은 폴더에서 검증했다. 제품 동작·기대값·제한 시간·재시도·CI 게이트는 완화하지 않았다.

## 최종 검사

| 검사                                                       | 결과                                               |
| ---------------------------------------------------------- | -------------------------------------------------- |
| `npm test`                                                 | 296 통과·기존 환경 의존 2개 생략, 45파일, 13.39초  |
| 공통 HTTP 단위 + 실제 API/세션 단위                        | 32 + 6개 통과. 이전 대비 총 16개 추가              |
| `npm run lint`, `npm run format:check`, `git diff --check` | 통과                                               |
| `npm run build`                                            | 타입·배포 빌드·PWA 생성 통과                       |
| 관련 앱 브라우저                                           | 12개 통과, 28.4초                                  |
| 최종 dist의 `npm run test:pwa`                             | 7개 통과, 21.1초                                   |
| 실제 Docker 인증·다중 탭                                   | 15 + 2개 통과, 38.5초 + 32.6초, 도구 전체 132713ms |

관련 앱 명령은 아래와 같다. 로컬 전용 설정은 기존 설정을 상속하고 포트만 5192로 분리했다. CI는 기존 `playwright.config.ts`가 같은 정규 testDir의 파일을 발견한다.

```powershell
npx playwright test --config var/axios-playwright.config.ts http-body-failure.spec.ts http-transport.spec.ts auth-session.spec.ts --output $httpOutput --max-failures=1
```

새 브라우저 4개는 매 테스트마다 별도 포트의 Node HTTP 서버에서 실제 401 헤더를 전송한 뒤 본문을 끊거나 지연한다. 인증 transport/세션을 mock하지 않고 실제 소스 모듈을 호출한다. 헤더 수신을 확인한 다음 Playwright clock으로 timeout을 진행한다. 갱신 1회·회원 재조회·refresh 401에서 회원/보안 상태 초기화를 검증한다. 빈 202/204 브라우저 2개도 추가했다.

기존 단위 CI는 새 16개를, full 범위의 기존 앱 E2E는 새 6개를 발견한다. CI 작업이나 중복 빌드를 추가하지 않았다. Docker 쿠키/프록시·다중 탭과 PWA 검사는 기존 auth-regression 경계를 유지한다.

## 배포·성능 및 한계

검증한 dist를 `ci-runtime` Nginx 이미지로 재사용했다. FE `f737ef5`와 CI 고정 BE `994ddd733f1ec3fcd0a65af8a7bd946a2adc3461`의 검사 시작 시점은 모두 clean이며, 이미지 SHA 라벨과 고정 이미지 ID를 도구로 확인했다. 전용 MySQL·Redis·Mailpit·Spring·Nginx의 쿠키/프록시와 두 탭의 실제 가입/재설정 대상을 검사했다.

```powershell
$env:AUTH_CI_FRONTEND_IMAGE='imhear-frontend:http-status52-ci'
$env:AUTH_MAILPIT_PORT='18036'
node tools/run-auth-ci.mjs . D:/SSAFY/관통프로젝트/.worktrees/backend-http-status-peer
```

Backend Maven verify는 Docker 캐시를 사용했으므로 이번 Maven 재실행 통과로 표현하지 않는다. 도구 소유 컨테이너·키 볼륨·네트워크·테스트 이미지와 임시 Backend 작업 트리만 정리하고 기존 DB·수집기·체크아웃을 보존했다.

같은 PC·Node/npm·production 빌드에서 리뷰 기준 `4165318`과 최종 구현을 각 1회 비교했다. dist/assets의 JS/CSS에 Python 기본 gzip을 파일별 적용해 합산했다.

| 지표             | 변경 전 → 후               |
| ---------------- | -------------------------- |
| 전체 JS/CSS 원본 | 446,741 → 446,982B (+241B) |
| 전체 JS/CSS gzip | 163,263 → 163,364B (+101B) |
| 초기 JS 원본     | 228,739 → 228,980B (+241B) |
| 초기 JS gzip     | 83,689 → 83,781B (+92B)    |

전송량 비교이며 런타임 속도 개선을 주장하지 않는다. 전체 앱 E2E·실기기 스크린리더/패스키·실제 증권사·외부 이메일·운영 부하·심층 보안 검수는 이번에 실행하지 않았다. 이전 구현의 광범위 검사 결과는 [초기 Axios 검증](2026-12-20-axios.md)과 구분한다.

Docker 로그인 지연은 준비 2회 후 6표본·동시성 1에서 p50=149ms·p95=198ms·오류 0이었다. 기존 로컬 예산을 확인한 관찰값이며, 운영 성능이나 전후 개선 수치가 아니다.

## develop 통합 충돌 해결

PR #49가 `90077f4dc6d3373c188855169b954a7b002fd910`으로 develop에 squash 병합된 뒤 PR #53과 충돌했다. PR 기준 `6e2c97d`에 최신 develop을 병합해 9파일을 해결했다.

- AGENTS·README·SECURITY·구조/개발 지침은 Axios·401 상태 보존 기준과 최신 오디오 바인딩 소유권 기준을 함께 유지한다. 이전 단계의 Axios 미도입/금지 문구로 되돌리지 않는다.
- package.json·lockfile은 검증한 PR 버전과 동일하다. Axios 1.22.0·Pinia 4.1.1을 유지하고 의존성을 새로 갱신하지 않았다.
- audio.ts·main.ts·새 오디오 13회귀는 최신 develop과 동일하다. HTTP·auth 소스, Nginx·Docker·CI 설정은 이전 PR 버전과 동일함을 diff로 확인했다.

| 통합 후 검사                            | 결과                                     |
| --------------------------------------- | ---------------------------------------- |
| 전체 단위                               | 309 통과·기존 환경 의존 2개 생략, 46파일 |
| HTTP·세션·음성·차트·시세 브라우저       | 36개 통과, 1.4분                         |
| 같은 dist의 PWA                         | 7개 통과, 30.0초                         |
| 정적·서식·타입·배포 빌드·diff/충돌 마커 | 통과                                     |
| JS/CSS 원본 / gzip                      | 446982 → 447309B / 163364 → 163464B      |
| 초기 JS 원본 / gzip                     | 228980 → 229307B / 83781 → 83877B        |

브라우저는 기존 로컬 설정의 5192 포트와 프로젝트 밖 임시 출력 폴더를 사용했다. PWA와 함께 실행하며 Vite가 PWA 프로필의 Windows 파일 잠금 EBUSY 경고를 기록했지만 명령 종료 코드는 0이며 36개가 모두 통과했다. 로컬 Spring 없이 초기 화면 조회에서 발생한 ECONNREFUSED는 실제 시세 연동 성공으로 해석하지 않는다.

이번 동기화에서 Docker 인증 전체를 재실행하지 않았다. HTTP·인증·프록시 코드는 앞서 실제 Docker 17개를 통과한 PR 버전과 동일하며, 통합 상태의 세션/HTTP 브라우저와 PWA를 다시 확인했다. 전체 앱·실기기·실증권사·운영 성능 검수도 미실행이다. 위 전송량은 같은 환경·각 1회 비교이며 런타임 개선 수치가 아니다.
