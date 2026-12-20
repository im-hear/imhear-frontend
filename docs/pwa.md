# PWA

설정의 **앱으로 이용하기**에서 설치한다. 설치 이벤트를 지원하는 브라우저에는 설치 버튼을, 그 외에는 홈 화면 추가 방법을 보여준다. 실제 `appinstalled` 이벤트나 standalone 실행을 확인한 뒤 설치 상태를 표시한다.

## 로컬 확인

```powershell
npm ci
npm run build
npm run preview
```

`npm run dev`에서는 Service Worker를 등록하지 않는다. 배포에는 HTTPS가 필요하며, localhost는 브라우저의 보안 컨텍스트 예외다. 휴대폰의 일반 HTTP LAN 주소는 설치·마이크 검증 환경으로 사용하지 않는다.

## 캐시와 갱신

- Workbox precache에는 빌드 시 확인된 JS·CSS·HTML·폰트·WebP·PWA 아이콘·작은 3D 이미지와 모드 이미지 파생본만 넣는다.
- API·인증 경로에는 SPA 오프라인 fallback을 적용하지 않는다. 일반 화면 쿼리는 현재 `/agent?voice=1`만 정확히 허용한다. 토큰·인증 코드·알 수 없는 매개변수·중복 매개변수가 추가된 주소는 허용하지 않는다. 시세·잔고·세션·비밀번호 복구 URL을 캐시하지 않는다.
- Runtime Cache·Background Sync·주문 재전송 큐를 만들지 않는다. 오프라인에서는 연결 상태를 지속 표시하고 오디오를 중지한다.
- 새 버전은 안내 후 **업데이트 적용**을 눌렀을 때만 새로 연다. 다른 탭이 새 Worker를 활성화해도 현재 입력을 자동으로 버리지 않는다.
- Nginx의 `sw.js`, `index.html`, manifest는 `no-cache`로 재검증한다. API 응답에는 `no-store`를 유지한다.

## 검증

`npm run build` 후 `npm run test:pwa`를 실행한다. 4173 포트의 전용 서버는 빌드 파일과 테스트용 응답만 제공하며 실제 증권사에 접속하지 않는다. 일반 E2E 결과와 별도로 `test-results-pwa/`에 저장한다.

검사는 설치 요건, 오프라인 lazy route·모드 이미지, API·토큰 URL 캐시 제외, 실패한 주문 요청의 미재전송, 업데이트 전 입력 보존을 확인한다. 실기기 홈 화면 설치·OS별 음성 기능은 별도 검수 대상이다. PWA 적용만으로 푸시 알림 서버나 인증·주문 API가 구현되지는 않는다.

참고: [Vite PWA](https://vite-pwa-org.netlify.app/guide/), [Service Worker 보안 컨텍스트](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API).

탐색 허용·제외 정규식은 URL의 pathname과 search를 합친 값에 적용된다. 두 규칙이 겹치면 제외 규칙이 우선한다. [Workbox NavigationRoute](https://developer.chrome.com/docs/workbox/modules/workbox-routing#how_to_register_a_navigation_route) 기준으로 일반 화면의 예외를 별도 허용 목록에 둔다.
