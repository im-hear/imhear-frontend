# 모바일 뉴스·공시 연결 구현 계획 · #40

> 실행: executing-plans, 테스트 우선·단계별 한글 커밋·최종 한 번의 읽기 전용 리뷰.

기반: origin/develop fb65702. 명세: docs/design/document-feed.md.
계약: backend #26 b1ea2c5, docs/documents-api.md. Vue3/TypeScript/Tailwind 기존 의존성과 토큰만 사용한다.

1. src/api/documents.ts와 테스트: unknown 런타임 검증, 요청 종목/종류/ID/시각/날짜/URL/검색 설명 일치, 페이지/커서 경계·JSON·오류 분리. RED→GREEN.
2. src/composables/documents.ts와 테스트: 취소/10초/세대 ID, 더 보기/중복 ID/커서 진전, 종류·종목 변경과 초기·추가 오류. RED→GREEN, API/상태 커밋.
3. DocumentFeed.vue + NewsPage.vue + StockPage.vue 연결: 기존 디자인/이야기 보존, 원문·검색 설명·일자·상태·조회폼·재시도·더 보기. Playwright 화면/상태 RED→GREEN, UI 커밋.
4. Nginx 경로와 PWA 명시적 뉴스 쿼리 연결. unit/lint/format/typecheck/build, Playwright/axe390px두모드/3테마·320px/200%, 실제 Spring+PG/프록시 확인. 합성20/100목록 DOM/로드와 빌드청크 영향 측정; 기본보다 부하증가 기록. 검증문서·커밋.
5. 최종 wholebranch 읽기 전용 리뷰 한 번, 중요한 지적은 재현·보완·검증 후 커밋. 사용자 요청은 다음 개발단계/커밋까지이며 push/PR/merge는 하지 않는다.

리뷰 초점: 알파벳 종목코드·공시 날짜 UTC이동 없음, 다른종목 늦은응답·본문누락, 중복/반복커서, HTTP/HTML/외부링크보안, 오프라인에서 실시간자료로 오인하지 않음.
