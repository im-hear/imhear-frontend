# 소셜 로그인 버튼 자산

2026-12-05 공식 배포 자산에서 심볼을 재사용했다. 생성형 AI로 브랜드 로고를 다시 그리지 않았다.

- `public/assets/auth/kakao-symbol.svg`: [카카오 공식 미리보기 SVG](https://developers.kakao.com/tool/images/resource/preview/login-complete-ko.svg)의 말풍선 path를 그대로 사용하고 viewBox만 심볼 영역으로 설정했다.
- `public/assets/auth/google-symbol.png`: [구글 공식 브랜딩 문서](https://developers.google.com/identity/branding-guidelines)의 [Google G 원본 PNG](https://developers.google.com/static/identity/images/g-logo.png)를 수정 없이 사용한다. 투명 배경·정사각형 비율을 유지하고 22px로 표시한다.
- 버튼 레이블은 이미지가 아닌 접근 가능한 텍스트다. 심볼은 장식용이며 중복 낭독하지 않는다.
- 카카오 배경 #FEE500, 구글 밝은 표면·공식 G는 ImHear 코발트 브랜드의 예외다. 두 버튼은 동일 크기로 제공한다.
- [카카오 디자인 가이드](https://developers.kakao.com/docs/ko/kakaologin/design-guide)와 [Google 브랜딩 가이드](https://developers.google.com/identity/branding-guidelines)를 참고했다. 실제 제공자 앱 검수·인증 성공까지 완료했다는 의미는 아니다.

초기 구글 SVG는 `foreignObject` 안의 HTML conic-gradient와 기본 채움이 없는 fallback path를 포함했다. `<img>`로 불러온 브라우저에서는 다색 대신 대부분 검게 표시되어 원본 PNG로 교체하고 해당 SVG를 제거했다. 회귀 테스트는 실제 로고 요소의 스크린샷에서 빨강·초록·파랑·노랑 픽셀을 확인한다.

`VITE_SOCIAL_LOGIN_ENABLED=false`가 기본이다. 실제 Spring OAuth 설정·제공자 등록·리다이렉트·프록시·실패 복귀를 검증한 환경에서만 true로 켠다. 프런트는 클라이언트 비밀·인가 코드 교환·토큰 저장을 담당하지 않는다.
