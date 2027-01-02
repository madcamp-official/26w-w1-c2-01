# 결정청 프론트엔드

저장소 루트에서 실행합니다. 의존성은 루트의 `package-lock.json` 하나로 관리합니다.

| 명령어 | 동작 |
|---|---|
| `npm ci` | 전체 의존성 설치 |
| `npm run dev` | 프론트엔드 3000번, 백엔드 8080번 실행 |
| `npm run dev:frontend` | 프론트엔드만 실행 |
| `npm run build -w frontend` | 타입 검사 후 `frontend/dist` 생성 |
| `npm run build` | 백엔드와 프론트엔드 모두 빌드 |

`index.html`에서 `src/main.tsx`를 불러옵니다. 화면 경로는 `src/App.tsx`에서 관리합니다.

`vite.config.ts`에서 React, Tailwind CSS, 개발 서버를 설정합니다.
`/api/` 요청과 `/api/socket` 연결은 기본적으로 배포된 백엔드 `https://test1206-api.madcamp-kaist.org`로 전달합니다.
로컬 백엔드 등 다른 서버를 사용할 때는 실행 전에 `API_PROXY_TARGET` 환경 변수를 지정합니다. (예: `http://127.0.0.1:8080`)

## API 연결

브라우저에서 `http://localhost:3000`을 열면 `/api` 요청은 Vite를 통해 백엔드로 전달됩니다.
Google OAuth 웹 클라이언트에 `http://localhost:3000/api/auth/google/callback`을 승인된 리디렉션 URI로 등록합니다.
외부 도메인은 기존 `APP_ORIGIN`을 사용합니다.

기록실은 로그인 후 실제 안건 목록을 조회합니다. 제목과 진행 상태는 목록에서, 상세 설명과 선택지는 배정 후 확인합니다.
