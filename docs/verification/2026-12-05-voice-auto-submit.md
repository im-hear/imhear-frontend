# 말하기 → 텍스트 → 자동 검색 검증

2026-12-05. 기준 `defebb0`, 브랜치 `feat/#11-mobile-investing-ui`.

## 변경

기존 구현은 임시 결과를 표시하지 않고, 확정 결과를 받은 뒤에도 브라우저의 `end`를 기다렸다. 이제 음성 중간 결과를 읽기 전용 입력창에 표시하고, `speechend`에서 `stop()`으로 확정을 요청한다. 모든 결과가 확정되면 `end`를 기다리지 않고 한 번 전송한다. 에이전트 질문 입력 상태에 확정 문장을 넣고 화면 갱신 후 기존 제출로 이어져 질문 말풍선이 나타난다.

확정 대기 상태에서도 검색 취소가 가능하다. 닫기·중지·오류·재시작 후 늦은 결과/종료는 전송하지 않는다. 빈 결과·임시 결과만 있는 종료도 전송하지 않는다. 기존 수동 입력·초안 보존·한국어 IME·중앙 마이크·모의주문 사용자 승인 흐름을 유지했다.

## 실행

| 명령/절차                                                                 | 결과                                   |
| ------------------------------------------------------------------------- | -------------------------------------- |
| 새 음성 흐름 E2E 구현 전                                                  | 인식 중 텍스트 입력창이 없어 실패 확인 |
| `npm run lint`, `npm test`, `npm run build`                               | 통과. 단위 테스트 33개                 |
| `npm run test:e2e -- e2e/agent-voice.spec.ts e2e/mobile.spec.ts`          | 20개 통과                              |
| 확정 대기 취소 사례 추가 후 `npm run test:e2e -- e2e/agent-voice.spec.ts` | 8개 통과                               |
| `npm run format:check`, `git diff --check`                                | 통과                                   |

브라우저 테스트는 최종 결과 뒤 `end` 이벤트를 보내지 않아도 바로 검색되고, 늦은 `end`/`result`가 중복 질문을 만들지 않는지 확인했다. 임시 텍스트 표시·발화 종료 시 확정 요청·확정 대기 취소·오류 후 재시도·미지원 수동 입력도 포함한다. 독립 코드 리뷰에서 지적된 추가 결함은 없었다.

인식 API는 제어 가능한 대역으로 바꾸고 실제 Vue 화면·초점·DOM·예시 대화 전송을 실행했다. 실제 음성 인식 서비스의 지연·물리 마이크·권한 팝업·iOS/Android/NVDA 음성 품질은 검수하지 않았다. 검색 응답은 현재 앱의 예시 도구 흐름이며 새 서버 연동을 의미하지 않는다.

## 화면

- [말하는 내용이 텍스트로 표시되는 화면](screenshots/2026-12-05/voice-live-transcript.png)
- [추가 클릭 없이 질문을 자동 전송한 화면](screenshots/2026-12-05/voice-auto-search.png)

API 의미는 [MDN stop](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/stop)·[speechend](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/speechend_event)·[interimResults](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/interimResults)를 확인했다. 종료만으로 성공을 판단하지 않고 확정된 결과를 기준으로 처리한다.
