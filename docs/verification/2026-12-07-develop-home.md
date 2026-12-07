# develop 홈 복원

사용자 요청에 따라 두 모드의 홈을 원격 develop `09db8b0` 기준으로 복원했다. 원격을 fetch해 기준 커밋을 확인했다.

- HomePage의 계좌·카드·목록·설명·하단 안내를 복원했다.
- 홈 전용 HomeAccountConnection은 develop의 AccountConnection과 동일한 blob(`48762e0dddef2d4ba683ad41e0d974fd28a476e1`)이다. 다른 페이지의 계좌 카드에는 영향을 주지 않는다.
- 홈에서만 모드 선택 버튼을 develop의 흰 선택 배경·기존 테두리·그림자로 표시하고 체크를 숨긴다. 다른 페이지의 코발트 선택 스타일은 유지한다.
- 단축키·최초 안내 정책·화면읽기·PWA·글자 크기 등 홈 외 기능은 유지한다.

검증: Vitest 64개, 관련 Playwright 43개, PWA 4개 통과. 타입 검사·프로덕션 빌드·lint·서식 검사·diff 검사를 수행했다. 390px·1440px에서 두 모드 캡처를 확인하고 선택 배경·글자색도 확인했다. 실행 로그·캡처는 `tasks/verification/2026-12-07/issue26-develop-home-*`에 보관했다. 실제 모바일 화면읽기 기기 검증은 수행하지 않았다.
