# PR49 오디오 알림 소유권 리뷰 대응

## 재현과 변경

- 기준: Pinia `4179632`, 이슈 #48·PR #49의 오디오 알림 및 `enableLiveSound()` 리뷰 2건.
- 이전 코드는 비동기 완료 시 모듈 전역 notify를 다시 선택했다. `enableLiveSound()`의 catch에는 sequence 검사도 없어 중지된 작업의 실패를 새 앱에 표시했다. 동일 handler를 재바인딩하면 이전 cleanup이 새 바인딩을 해제하는 경우도 재현했다.
- 각 알림 바인딩을 고유 객체로 구분하고, 작업 시작 시 바인딩과 알림 함수를 캡처한다. TTS·효과음의 성공/실패에 소유권과 sequence를 함께 검사한다. 바인딩 교체·현재 바인딩 해제는 이전 오디오를 중지하고 작업을 무효화하며, 이전 cleanup은 새 소유자를 건드리지 않는다.
- 종료 책임은 `App.vue`의 기존 scope 바인딩 해제가 맡는다. `main.ts`의 무조건 전역 stopAudio 호출을 제거해 이전 앱의 늦은 종료가 새 앱의 재생을 중지하지 않게 했다.
- 완료·오류 콜백이 새 안내를 시작한 뒤 이전 처리로 상태를 덮는 경우도 재현했다. 콜백 뒤 상태 변경과 report에서 작업 유효성을 다시 확인한다. 현재 소유자의 정상 실패 안내는 유지한다.
- AGENTS.md와 구조 지침에 바인딩 수명·시작 시 캡처·실패 및 콜백 이후 유효성 검사를 추가했다. API·인증·DB·패키지·CI 게이트 변경은 없다.

## 회귀 검사

`tests/unit/features/accessibility/stores/audioNotifications.test.ts`에서 서로 다른 실제 Pinia 토스트와 제어 가능한 AudioContext.resume/TTS 콜백을 사용한다. 테스트 파일은 기존 Vitest CI 발견 경로에 포함된다.

| 보호 조건                                                       | 재현 및 결과                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A 작업 대기 → B 바인딩 → A 성공/실패, 중지/해제 후 늦은 응답    | 최초 9개 중 7실패·2통과. 소유권·sequence 보완 후 통과                                 |
| 동일 handler의 새 바인딩, 이전 cleanup, 새 TTS/효과음 상태 보존 | 앱별 실제 notice와 liveSoundArmed/speechMode/audioMessage로 확인                      |
| onComplete에서 새 앱 안내 시작                                  | 추가 회귀 1개 실패 재현 후 콜백 뒤 active 검사로 통과                                 |
| 같은 바인딩의 onError에서 새 안내 시작                          | 비동기 utterance.onerror·동기 speak 예외 2개 실패 재현 후 report의 active 검사로 통과 |
| 최종 신규 회귀                                                  | 13개 모두 통과, 기존 audioSequence 6개와 함께 19개 통과                               |

테스트 기대값·대기 시간·재시도·생략 조건을 완화하지 않았다. 코드 보완 뒤 전체 단위와 관련 브라우저를 다시 실행하며 중간 결과를 최종 결과와 구분한다.

## 최종 검증

| 검사                                                   | 결과                                     |
| ------------------------------------------------------ | ---------------------------------------- |
| npm test                                               | 271 통과·기존 환경 의존 2개 생략, 44파일 |
| npm run lint / npm run format:check / git diff --check | 통과                                     |
| npm run build                                          | 타입·배포 빌드·PWA 생성 통과             |
| 음성·차트·시세 브라우저                                | 최종 코드에서 24개 통과, 58.5초          |
| 같은 배포 빌드의 PWA                                   | 7개 통과, 20.3초                         |

브라우저는 Windows Edge·재시도 0이며 표준 설정을 상속한 추적 제외 `var/pinia-playwright.config.ts`에서 포트 5188과 결과 경로만 분리한다.

```sh
npx playwright test --config var/pinia-playwright.config.ts action-feedback.spec.ts page-reader.spec.ts chart-sonification.spec.ts chart-guidance.spec.ts kiwoom-stream.spec.ts --max-failures=1
npx playwright test --config playwright.pwa.config.ts --max-failures=1
```

로컬 Spring 8080 없이 실행하므로 일부 화면의 초기 조회에는 ECONNREFUSED 로그가 있다. 이 검사는 명시적 브라우저 fixture와 사용자 흐름을 확인하며 실제 시세 파이프라인 연동 성공으로 해석하지 않는다.

## 성능 영향과 검증 경계

같은 Windows·Node 26.13.1·npm 11.20.0·배포 모드에서 기존 `4179632` 산출물과 최종 오디오 수정 산출물의 JS/CSS를 각각 1회 Python 기본 gzip으로 집계했다.

| 지표             | 변경 전 | 변경 후 |  차이 |
| ---------------- | ------: | ------: | ----: |
| 전체 JS/CSS 원본 | 387007B | 387334B | +327B |
| 전체 JS/CSS gzip | 142120B | 142221B | +101B |
| 초기 JS 원본     | 169068B | 169395B | +327B |
| 초기 JS gzip     |  62477B |  62559B |  +82B |

UI/API나 폴링 주기 변경은 없고 바인딩·콜백 유효성 검사 비용이 추가된다. 전송량 비교이며 실제 사용자 INP·오디오 지연·메모리 개선이나 운영 성능을 주장하지 않는다.

이번 범위에는 Docker 인증·서버/DB·전체 앱 E2E·실기기 VoiceOver/TalkBack·실제 마이크/오디오 장치 검수를 다시 실행하지 않았다. 이전 Pinia/인증 검증은 [기존 기록](2026-12-20-pinia.md)의 당시 커밋에 대한 결과다. Axios PR53은 변경하지 않으며 선행 PR49 반영 후 develop 동기화가 필요하다.
