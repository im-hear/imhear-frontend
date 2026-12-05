# 소셜 로그인·AI 자산 추천 Implementation Plan

> **For agentic workers:** Use executing-plans to implement this plan task-by-task.

**Goal:** 필수 카카오·구글 로그인 UI를 추가하고, 선택 동의 기반 AI 자산 추천·소비자 보호를 후순위 명세와 Figma로 정리한다.
**Architecture:** 기존 Vue 인증 화면과 Spring 세션 경계를 유지한다. 프런트는 제공자 인증 시작만 담당하며, 실제 서버 미연결 상태에서는 성공을 만들지 않는다. 추천·성향 수집·위험 비교 엔진은 이번에 구현하지 않는다.
**Tech Stack:** Vue 3, TypeScript, 기존 CSS/Tailwind, Vitest, Playwright, Figma MCP, Notion.
**Spec:** `docs/design/ai-asset-recommendation.md`; 상위 `design/INVESTMENT-PROFILE-SURVEY.md`.

## Global Constraints

- 사용자 지정 #1D4ED8·#14253D와 독립 접근성 설정 유지. 제공자 버튼은 공식 브랜드 예외.
- 미동의자는 성향 질문·답변·점수·추론 프로필을 수집하거나 생성하지 않는다.
- 인증 성공·성향 동의·위험 고지 확인·주문 승인은 각각 다른 상태다.
- 기존 #11 모바일 UI 작업의 연속으로 현재 브랜치를 사용하며 unrelated 변경을 보존한다.
- 소셜 로그인 P0, AI 자산 추천·성향 수집·비교 고지 패키지는 P2/3순위. 상품 자체의 공통 위험 안내는 유지한다.

## Review Focus

- OAuth 제공자 취소/실패/연결 전 상태가 로그인 성공으로 표시되지 않는다.
- 미동의/미선택에서 설문 DOM·전송·저장·개인화 추론이 없다.
- 소셜 경로도 최초 가입 때 서비스의 독립 동의를 거친다. 이메일 일치만으로 기존 계정을 병합하지 않는다.
- 성향과 상품 등급은 다른 척도이며 승인된 버전 매핑 없이는 비교하지 않는다.
- 고대비·320px·확대·키보드·초점·상태 안내를 확인한다.

## Tasks

- [x] 요구사항·기능 명세의 기존 인증 제외 문구를 수정하고 AI-022를 추천·보호 명세로 구체화한다.
- [x] 로컬 설문 문서를 동의 선행 정책으로 갱신하고 상세 추천 명세를 작성한다.
- [x] 소셜 인증 시작과 미동의 분기의 실패 테스트를 먼저 실행한다.
- [x] 재사용 SocialLoginButtons, 고정 서버 시작 경로, 가입 선택 동의 UI를 구현한다.
- [x] Figma 기존 Foundation·컴포넌트를 재사용해 새 영역에 인증·동의 분기·추천·고지 화면과 화살표를 추가한다.
- [x] 단위·브라우저·접근성·리플로·lint·typecheck·build를 검증한다.
- [x] 중요한 완료 단위에서 한국어 형식으로 커밋하고 결과와 미연결 범위를 기록한다.

검증: `docs/verification/2026-12-05-social-login-recommendation.md`. 첫 문서 커밋 `dc10158`. 실제 OAuth·추천 엔진은 미연결 상태로 보존한다.
