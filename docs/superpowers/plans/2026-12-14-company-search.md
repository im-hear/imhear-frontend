# 회사명 검색 구현 계획

사용자 요청은 뉴스·공시를 회사 이름으로도 찾는 것이다. 기존 branch feat/#40-document-feed 후속이며 최신원격develop fb65702 불변 확인.
명세 docs/design/company-search.md. backend feat/#26-document-read-api 후속회사검색 API 사용. API/브라우저비밀 없음.

1. API응답/입력 및 취소·300ms·10초 상태 테스트 RED→GREEN. src/api/documents.ts, composables/companySearch.ts.
2. 기본폼 CompanySearch.vue와 NewsPage 연결, 회사 일부/모호성/한글IME/영문/띄어쓰기/코드/초점 Playwright RED→GREEN. 엔터 한회사 자동선택·모호하면목록, 둘다동작. API/화면한글커밋.
3. companies Nginx 프록시, 기존API/PWA쿼리그대로; 전체lint/format/unit/build/E2E/PWA, 실제Spring기업4,024개중조회, 성능/새스크린샷·문서 갱신.
4. backend+frontend 후속전체한번의읽기전용리뷰, 중요지적재현보완·검증·커밋. 실행executing-plans, 추적이슈40/26, push/PR없음.
