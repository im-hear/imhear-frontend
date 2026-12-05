# 전맹 모드 조작 체계 Implementation Plan

> **For agentic workers:** Use executing-plans. 기존 #11 브랜치의 연속 작업이다.

**Goal:** 모드 선택 전 랜딩부터 접근 가능한 첫 도움말과 음성·키보드·모바일 탐색을 제공한다.
**Architecture:** 기본 HTML 탐색은 유지한다. 독립 설정으로 화면읽기 사용·앱 보조 탐색·자동 도움말을 제어하고, 기존 BaseDialog/오디오 제어를 재사용한다.
**Tech Stack:** Vue 3, TypeScript, Vitest, Playwright, 기존 CSS.
**Spec:** `docs/design/voice-navigation.md`.

## 작업

- [x] 모드·테마·음성 독립성을 유지하는 설정과 보조 탐색 실패 테스트를 작성한다.
- [x] DOM 초점·방향키·전용 영역 스와이프 제어와 입력/모달 예외를 구현한다.
- [x] 도움말 모달·음성 자동 시도·중지/재시도·최초 진입 제어와 랜딩을 구현한다.
- [x] 키보드·터치·화면읽기 비개입·마이크 회귀·테마/확대 및 빌드를 검증한다.
- [x] 독립 코드 리뷰, 실제 화면 검수, 한국어 커밋과 미검증 범위를 기록한다.

사용자 추가 요청: 로그인 방패 장식 제거, 가로 글자 크기 바, 큰 글씨 모드의 중지 버튼과 눌림/확인 피드백, 보조 탐색과 독립적인 초점 낭독까지 반영했다. 결과는 `docs/verification/2026-12-05-voice-navigation.md`에 기록한다. 실제 NVDA/VoiceOver/TalkBack 기기 검수는 미실행이다.
