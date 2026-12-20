# 뉴스·공시 경계 계약 v1

Backend #26 / Frontend #40의 출처 URL·해시·기업코드 계약이다. 제공자와 소비자는 같은 42개 fixture를 사용한다.

- 원본: backend src/test/resources/contracts/document-boundary-v1.json
- 소비자 복사본: frontend tests/fixtures/news/contracts/document-boundary-v1.json
- SHA-256: 1a09a365c43e50f9233eeb443d9b0474d4c10877c37fe01931e54526c2735ab8

HTTP(S) 출처 URL은 최대 2048자, 실제 호스트와 0~65535 포트만 허용한다. 명시한 빈 포트, userinfo(빈 userinfo 포함), raw 공백·제어문자·백슬래시·부적절한 URI 문자, percent-encoded 호스트 및 zone ID는 제외한다.
DNS는 STD3 형태, IPv4는 네 개의 표준 십진수 옥텟, IPv6는 대괄호 리터럴을 사용한다. 브라우저의 IPv4 축약·8진수 자동 보정을 허용하지 않는다. 일반 한글 IDN과 Unicode 경로를 검증한다. Java의 URI+IDN 검증과 브라우저 URL은 서로 다른 표준 구현이므로 전체 WHATWG 문법의 동등성을 주장하지 않는다. 지원 프로필을 넓힐 때 양쪽 경계 사례를 함께 추가한다.

contentHash는 소문자 64자리 hex 필수, summaryContentHash는 null 또는 같은 hex, corpCode는 앞자리 0을 포함한 8자리 숫자 문자열이다.
원래 URL/문자열은 검증 후 보존한다. 잘못된 데이터는 200 목록에 포함하지 않고 DOCUMENT_DATA_INVALID / 503 / retryable=false로 처리한다. SQL 구현 오류는 이 경우와 구분해 INTERNAL_ERROR / 500이다.

DocumentBoundaryContractTests는 실제 Repository의 RowMapper를 통과시킨다. 프런트엔드 documents.contract.test.ts는 공개 parseDocumentPage를 통과시킨다. 실제 PostgreSQL+MockMvc 통합 검사는 잘못된 포트가 저장된 경우의 HTTP 응답까지 확인한다.

Backend Maven verify와 Frontend npm test에서 각 복사본을 검사한다. 서로 다른 비공개 저장소 사이를 CI가 자동으로 읽는 검사는 없으므로, 계약 변경 PR은 양쪽 fixture의 버전·바이트 SHA와 연결 PR을 확인해야 한다. 배포는 서버/소비자 양쪽이 같은 프로필을 수용한 뒤 진행한다.

## 프런트 오류 처리·복구

서버의 27개 내부 Reason은 HTTP 응답에 포함되지 않는다. 클라이언트는 기존 공개 오류 4종을 처리한다.
DocumentApiErrorCode는 공개 코드와 로컬 입력/응답 검증 코드를 타입으로 제한한다.
응답의 실제 HTTP status와 알려진 code의 매핑을 확인하며, body.status가 있으면 실제 status와 같아야 한다.
기존 code-only JSON 오류도 같은 HTTP 매핑일 때 수용한다. 알 수 없는 코드·일치하지 않는 본문은 HTTP 기준의 안전한 기본 오류로 처리한다.

| 오류                         | 안내·복구                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| INVALID_DOCUMENT_QUERY / 400 | 조회 조건 수정. 더 보기의 커서 오류는 기존 목록을 유지하고 잘못된 nextCursor를 폐기, 사용자가 처음부터 불러오기 선택 |
| DOCUMENTS_UNAVAILABLE / 503  | 일시 조회 실패 안내, 사용자 재시도                                                                                   |
| DOCUMENT_DATA_INVALID / 503  | 받은 자료를 표시할 수 없다는 안내. 빈 목록/예시 기사로 바꾸지 않음                                                   |
| INTERNAL_ERROR / 500         | 서비스 문제 안내. 사용자 입력 오류로 안내하지 않음                                                                   |
| INVALID_DOCUMENT_RESPONSE    | 성공 응답이 계약을 위반한 경우. 자료를 표시할 수 없다는 안전한 안내                                                  |

retryable=true는 유효한 DOCUMENTS_UNAVAILABLE 응답에서만 보존한다. 내부/데이터/입력 오류는 false다.
힌트가 true여도 자동 재시도·자동 새로고침은 추가하지 않았다. 사용자가 누르는 읽기 재시도는 별개다.
서버 detail·title·SQL·원천 오류 본문·검증하지 않은 traceId를 보관하거나 화면에 표시하지 않는다.
요청 취소·세대 번호·10초 제한을 유지하며 이전 종목/탭의 늦은 응답은 무시한다.

오류는 기존 role=status에 지속적으로 표시한다. 같은 목록 버튼의 라벨만 변경해 키보드 초점을 유지한다.
회사 검색도 400/500/데이터 오류를 구분하고, 입력값·초점을 유지한다.
선택 문자열과 스냅샷의 null은 기존 계약대로 허용하며 공시 제목 상한은 서버와 같은 1,000자다.

당시 경계 계약 변경은 기존 API·composable·컴포넌트를 유지했다. 현재 파일은 `src/features/news`의 api/composables/components와 `tests/fixtures/news/contracts`에 있다. #45 폴더 정리에서도 이 계약과 fixture 바이트, 기존 fetch·전용 오류 처리를 유지하며 Pinia 도입은 포함하지 않는다.

## 연결 검증

- Backend PR #27 / commit18744e4: 공통 fixture42건과 추가 저장 메타데이터 검증.
- Frontend PR #41: 같은 바이트의 fixture42건, 버전 검사1건, 추가 메타데이터13건을 공개 parseDocumentPage로 검사.
- 양쪽 fixture SHA-256 동일 여부를 실제 파일로 확인했다. 서로 다른 비공개 저장소의 원격 CI를 자동 연결하는 검사는 없다.
- 서버 배포 후 이 소비 화면을 적용한다. fixture/프로필 변경은 연결 PR과 버전·SHA를 함께 검토한다.
- [2026-12-16 검증·화면·성능 기록](../verification/2026-12-16-document-boundary.md).
