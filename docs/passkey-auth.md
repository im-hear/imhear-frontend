# 패스키 인증 UI (#42)

기준 develop fb65702. 백엔드 #34와 함께 사용한다.

## 화면 흐름

랜딩에서 큰 글씨/음성 모드 → 로그인. 가입 전 별도 설정 화면은 없다.
음성 모드를 처음 선택한 경우에만 기존 조작 도움말을 한 번 보여준다. 글자/대비/소리는 설정에서 조절한다.
이전 /setup 주소는 /settings로 연결해 기존 링크를 보존한다.

- /login: 패스키 로그인, 이메일 회원가입, 계정 복구. 기존 소셜 버튼은 로그인 화면에서만 유지하며 OAuth 연결은 후속이다.
- /signup: 이메일 한 개 → 메일 확인 → 필수 안내 동의 + 선택 투자성향 동의 → 패스키 등록 → 복구 코드 보관.
- /recover: 이메일 확인 + 복구 코드 붙여넣기 → 새 패스키 → 새 코드. 이메일만으로 복구하지 않는다.
- /auth/confirm: 메일 링크 확인 버튼. fragment 비밀값은 router/분석 초기화 전에 history에서 제거한다. GET으로 자동 소비하지 않는다.
- /profile: 실제 로그인 회원과 로그아웃. /security에서 현재 패스키 재인증 후 복구 코드를 재발급한다.

일반 회원가입에는 소셜 버튼/비밀번호/투자금 선택을 넣지 않는다. 닉네임은 접어서 선택 입력한다.
투자성향 미동의가 기본이며 설문·자산 정보를 받지 않는다. 화면 안내는 개발용이며 운영 약관은 별도 확정해야 한다.

## 구조·보안

pages → features/auth(ui/composables/model/api) → shared/api. 기존 전역 테마·TTS·초점 도구를 재사용한다.
WebAuthn의 바이너리를 base64url로 명시 변환해 navigator.credentials.create/get을 호출한다.
기기 인증 전 앱 음성을 중지하고, 취소/미지원/권한·서버 오류를 고정 한국어 문구로 표시한다.
Passkey는 OS 생체인증 또는 PIN이며 자체 지문·음성 인증이나 실명확인이 아니다.

Access JWT는 앱 인스턴스의 비공개 closure에만 보관한다. Refresh는 서버 HttpOnly 쿠키다.
새로고침 시 refresh, me, logout을 실제 API에 연결한다. 자동 회전은 단일 Promise와 Web Locks로 조정하고 쓰기 재시도는 하지 않는다.
CSRF 쿠키/헤더는 서버 계약을 따르며, 로그인·갱신 뒤 다시 발급한다. 복구 코드 재발급은 Bearer AND CSRF + 새 WebAuthn 서명을 요구한다.

복구 코드는 한 번만 표시하며 사용자가 복사/파일 저장한다. 입력·코드를 자동 TTS/Agent에 보내거나 영구 저장하지 않는다.
화면 전체 읽기에서 비밀 입력값은 제외하고 label과 고정 오류만 읽는다. 사용자 OS 화면읽기의 수동 접근은 유지한다.
인증 응답/개인 API는 no-store, /auth/confirm은 PWA navigation fallback에서 제외한다. API 쓰기를 offline queue로 보내지 않는다.

## 실행·검증

백엔드 #34에서 tools/member-local.ps1 Start 후 RunE2e를 실행하면 테스트 DB·Redis 13·요청 제한 키·Mailpit를 격리한 8081 서버가 실행된다. 일반 실행은 Run을 사용한다. 프런트 주소는 반드시 http://localhost:5173이다.
RP ID localhost와 127.0.0.1은 다르다. 배포 시 같은 HTTPS origin의 /api 프록시와 서버 RP/origin을 함께 설정한다.
MARKET_API_TARGET은 Vite 서버 전용 환경 변수이고 기본 http://127.0.0.1:8080이다. 비밀값을 VITE_*에 넣지 않는다.

```powershell
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run test:pwa
# 테스트 전용 Spring 8081 + imhear_member_test + Mailpit 18035 필요
# 기존 5173 서버가 8080을 바라보면 종료 후 이 설정으로 다시 실행한다.
$env:MARKET_API_TARGET='http://127.0.0.1:8081'
npm run test:auth
```

별도 e2e-auth는 실제 Spring + CDP 가상 인증기로 가입/로그인/복구/재발급과 이전 자격 폐기를 확인한다.
일반 e2e는 API를 격리한 기존 화면 회귀 검사다. 자동 axe/키보드 검사는 실제 VoiceOver/TalkBack/NVDA 검증이 아니다.
가상 인증기 개인키·메일 비밀값·코드는 테스트 내부에서만 쓰고 결과 로그에 출력하지 않는다.

신규 경로 성능 목표는 로컬 동시성 1에서 서명 검증 POST p95 500ms 이내로 제안한다. OS 사용자 대기/이메일 전송은 제외한다.
기능 보안을 줄여 목표를 맞추지 않는다. 결과·표본·한계는 검증 기록에 남긴다. 운영 SLO가 아니다.

추가 패스키 관리·기기 변경 보안 알림·수동 본인확인 복구·주문 내용 결합 재인증·소셜 OAuth는 후속이다.

최종 결과는 [검증 기록](evidence/passkey-auth-validation.md)을 참고한다.
