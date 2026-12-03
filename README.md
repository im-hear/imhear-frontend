# imhear-frontend

Vue 3·TypeScript·Vite·Tailwind CSS 기반 초기 개발 환경입니다. 시작 화면과 도구 설정만 포함합니다.
시세·차트·음성·모드 선택·API 연결은 후속 이슈에서 구현합니다.

## 준비와 실행

Node.js 26.13.1 LTS와 npm 11을 사용합니다. `.node-version`과 `.nvmrc`에 버전을 기록했습니다.
기존 fnm을 사용하는 경우 `fnm install 26.13.1` 후 `fnm use 26.13.1`로 선택할 수 있습니다.

```powershell
npm ci
npm run dev
```

http://127.0.0.1:5173 에 접속합니다. 백엔드와 외부 계정 없이 실행됩니다.
`.env.example`은 템플릿이며, Vite의 `VITE_*` 변수는 브라우저에 공개되므로 비밀값을 넣지 않습니다.

## 검사와 빌드

```powershell
npm run lint
npm run format:check
npm test
npm run build
npm run preview
```

`build`에는 타입 검사가 포함됩니다. `npm run typecheck`로 별도 실행할 수 있습니다.
Vitest는 외부 서비스 없이 루트 컴포넌트가 마운트되는지 검사합니다.
서식 수정은 `npm run format`을 사용합니다.

## Docker

```powershell
docker compose up --build -d
docker compose down
```

Docker Desktop이 필요합니다. 포트 5173에서 정적 빌드 결과를 확인합니다.
CI는 설치·ESLint·서식·기동 검사·타입 검사·빌드·이미지 빌드를 수행합니다. 배포는 구성하지 않습니다.

## 협업

[Discord·Mattermost 개발 알림](docs/notifications.md)에서 알림 범위·Secrets 등록·활성화 순서를 확인합니다.

- [에이전트 작업 지침](AGENTS.md)
- [공통 개발 규칙](docs/engineering/team-rules.md)
- [저장소별 개발 기준](docs/engineering/development.md)
- [Codex·팀 코드 리뷰](docs/engineering/code-review.md)
- [보안 검토 정책](SECURITY.md)

[개발 지침](AGENTS.md)을 따릅니다. 초기 설정은 [#1](https://github.com/im-hear/imhear-frontend/issues/1)에서 관리합니다.

## 초기 설정 검증 기록

2026-12-01 로컬 검증: ESLint, Prettier, Vitest 1개, 타입 검사, Vite 빌드, npm 취약점 0건, Docker 이미지 빌드와 HTTP 200 통과.
GitHub Actions는 설정만 추가했으며 원격 실행 결과는 아직 없습니다.
