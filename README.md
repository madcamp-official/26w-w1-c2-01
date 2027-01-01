# 26w-w1-c2-01

## 공통과제 I : 웹 기반 프로젝트 (2인 1팀)

**목적:** 공통 과제를 함께 수행하며 웹 개발의 전체 흐름을 빠르게 익히고 협업에 적응하기

**결과물:** 기획부터 배포까지 완료된 웹 서비스와 관련 문서 일체

---

## 팀원

| 이름 | 학교 | GitHub | 역할 |
|---|---|---|---|
| 팀원 1 |  |  |  |
| 팀원 2 |  |  |  |

---

## 기획안

- **주제:** 익명 배심원단이 일상의 고민을 투표로 결정하는 웹 서비스
- **목적:** 일상 속 선택의 부담을 줄이고 다른 사람의 결정에 참여하는 재미를 제공
- **핵심 기능:**
  - 고민과 선택지를 등록하고 배심원 수, 마감 시간, 추가 제안 허용 여부 설정
  - 익명 배심원 3명을 기본 배정하고, 작성자가 허용하면 첫 배심원이 선택지 추가
  - 블라인드 투표로 최종 판결을 내리고 참여 기록 조회, 종료 안건 재체험 및 결과 공유
- **예상 사용자:** 사소한 결정에 타인의 의견이 필요하거나 익명 투표를 즐기는 10~30대
- **팀원별 역할:** 프론트엔드는 화면 설계와 투표·판결 연출을, 백엔드는 DB·API 설계와 배심원 배정·투표 집계를 담당


### 개발 일정

| 날짜 | 목표 |
|---|---|
| Day 1 |  |
| Day 2 |  |
| Day 3 |  |
| Day 4 |  |
| Day 5 |  |
| Day 6 |  |
| Day 7 |  |

---

## 기능 명세서

### 핵심 기능

- [ ] 로그인: Google 로그인 후 아이디 중복 확인 및 최초 1회 등록 (변경 불가)
- [ ] 안건 등록: 제목·상황·선택지 입력, 제안 허용 여부·배심원 수·마감 설정
- [ ] 익명 배정: 기본 3명 배정, 참여 부족·마감 임박 안건 우선 배정 및 건너뛰기
- [ ] 와일드카드: 제안 허용 시 첫 배심원이 선택지 1개 추가 또는 제안 포기
- [ ] 블라인드 투표: 1인 1표, 추천 이유 작성 가능, 종료 전 득표 비공개
- [ ] 최종 판정: 정원 충족 또는 마감 시 최다 득표 선택지 추천, 동률 시 공동 추천
- [ ] 활동 기록: 작성·제안·투표 내역과 개인별 판정 결과 조회

### 선택 기능

- [ ] 이미지 첨부: 안건 작성 시 사진 추가 및 삭제
- [ ] 재체험: 종료 안건에 다시 투표한 뒤 실제 결과와 비교
- [ ] 친구 초대: 배심원 참여 링크 생성 및 공유
- [ ] 결과 공유: 판정 이미지 카드 생성·저장·공유

---

## IA 및 화면 설계서

### 서비스 구조 (IA)

<!-- Figma 링크 또는 이미지 첨부 -->

### 페이지별 화면 설계

| 페이지 | 주요 UI 요소 | 사용자 행동 | 비고 |
|---|---|---|---|
| 메인 |  |  |  |
|  |  |  |  |
|  |  |  |  |

---

## DB 스키마

[![익명 배심원단 ERD · 테이블 8개와 관계 14개](docs/erd.svg)](docs/erd.svg)

[ERD 확대 보기](docs/erd.svg) · [테이블별 필드 및 제약조건](docs/db-schema.md)

### 사용자 테이블 예시

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `google_sub` | VARCHAR(255) | O | Google 계정 식별자 |
| `username` | VARCHAR(20) | X | 영문·숫자·밑줄 3~20자 |
| `created_at` | DATETIME(3) | O | 최초 로그인 시각 |

```sql
CREATE TABLE users (
	id           INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
	google_sub   VARCHAR(255)   CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	username     VARCHAR(20)    CHARACTER SET ascii COLLATE ascii_general_ci NULL,
	created_at   DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	UNIQUE (google_sub),
	UNIQUE (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

## API 문서

[기능별 API 명세서](docs/api.md)

---

## 배포 결과물

- **서비스 URL:**
- **시연 영상:** (선택)

### 실행 방법

```bash
# 환경 설정
cp -n backend/.env.example backend/.env

# 의존성 설치
npm install

# backend/.env의 DATABASE_URL을 MySQL 개발 DB 주소로 설정한 뒤 실행
npm run db:deploy -w backend

# 실행
npm run dev

# 개별 실행 시 각각 별도 터미널에서 실행
npm run dev:frontend  # http://localhost:3000
npm run dev:backend   # http://localhost:8080
```

### Google 로그인

[Google Cloud 콘솔](https://console.cloud.google.com/auth/clients)에서 웹 애플리케이션용 OAuth 클라이언트를 만들고 `backend/.env`에 설정한다. Firebase 웹 API 키는 OAuth 클라이언트 시크릿으로 사용할 수 없다.

```dotenv
APP_ORIGIN=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

| 환경 | APP_ORIGIN | 승인된 리디렉션 URI |
|---|---|---|
| 로컬 | `http://localhost:3000` | `http://localhost:3000/api/auth/google/callback` |
| 테스트 | `https://test1206.madcamp-kaist.org` | `https://test1206.madcamp-kaist.org/api/auth/google/callback` |

설정 후 백엔드를 재시작한다. 브라우저에서 같은 출처의 `/api/auth/google`로 이동하면 로그인 후 홈으로 돌아온다. `GET /api/users/me`의 `username`이 null이면 최초 아이디 등록이 필요하다.

### Prisma

[Prisma 스키마](backend/prisma/schema.prisma) · [초기 마이그레이션](backend/prisma/migrations/20270101000000_init/migration.sql)

- `npm run db:validate -w backend`로 스키마를 검증한다. 백엔드 실행과 빌드 시 Prisma Client를 자동 생성한다.
- 생성 열, CHECK, 컬럼별 COLLATE는 마이그레이션 SQL에 정의한다. 빈 DB도 `db:deploy`로 초기화한다.
- 테스트는 이름이 `_test`로 끝나는 별도 MySQL DB에서 실행한다. 스키마 테스트는 롤백하고, 인증 테스트는 종료 시 생성한 계정과 세션을 삭제한다.

```bash
# TEST_DATABASE_URL에 테스트 DB 연결 주소를 설정한 뒤 실행
DATABASE_URL="${TEST_DATABASE_URL:?}" npm run db:deploy -w backend
DATABASE_URL="${TEST_DATABASE_URL:?}" npm test -w backend
```

### 이미지 저장

`POST /api/images`로 업로드하면 서버가 WebP로 변환해 `backend/uploads/`에 저장한다. 고민 등록에는 응답의 `id`를, 이미지 표시에는 `url`을 사용한다. [이미지 API 명세](docs/api.md#이미지)

업로드 폴더는 Git에서 제외된다. 서버를 이전할 때는 MySQL과 이 폴더를 함께 백업한다.

### 기술 스택

| 분류 | 사용 기술 |
|---|---|
| Frontend | Vite |
| Backend | Node.js 26, Express, TypeScript, Google OAuth 2.0 |
| Database | MySQL 9.7 LTS, Prisma ORM |
| Deployment | Cloudflare DNS |
| 기타 |  |

---

## 회고 문서

> [KPT 방법론 참고](https://velog.io/@habwa/%EB%8B%A8%EA%B8%B0-%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8-%ED%9A%8C%EA%B3%A0-KPT-%EB%B0%A9%EB%B2%95%EB%A1%A0)

### Keep — 잘 된 점, 다음에도 유지할 것

-
-
-

### Problem — 아쉬웠던 점, 개선이 필요한 것

-
-
-

### Try — 다음번에 시도해볼 것

-
-
-

### 팀원별 소감

**팀원 1:**

> 

**팀원 2:**

> 

---

## 참고 자료

- [SDD(스펙 주도 개발) 이해하기](https://news.hada.io/topic?id=21338)
- [Software Design Document Best Practices](https://www.atlassian.com/work-management/project-management/design-document)
- [IA 정보구조도 작성 방법](https://brunch.co.kr/@nyonyo/7)
- [기획자 화면설계서 작성법](https://brunch.co.kr/@soup/10)
- [Figma 와이어프레임 가이드](https://www.figma.com/ko-kr/resource-library/what-is-wireframing/)
- [무료 Figma 와이어프레임 키트](https://www.figma.com/ko-kr/templates/wireframe-kits/)
- [와이어프레임 실전](https://www.elancer.co.kr/blog/view?seq=164)
- [ERD/DB 설계 총정리](https://inpa.tistory.com/entry/DB-%F0%9F%93%9A-%EB%8D%B0%EC%9D%B4%ED%84%B0-%EB%AA%A8%EB%8D%B8%EB%A7%81-%EA%B0%9C%EB%85%90-ERD-%EB%8B%A4%EC%9D%B4%EC%96%B4%EA%B7%B8%EB%9E%A8)
- [API 명세서 작성 가이드라인](https://velog.io/@sebinChu/BackEnd-API-%EB%AA%85%EC%84%B8%EC%84%9C-%EC%9E%91%EC%84%B1-%EA%B0%80%EC%9D%B4%EB%93%9C-%EB%9D%BC%EC%9D%B8)
- [좋은 README 작성하는 방법](https://velog.io/@sabo/good-readme)
- [단기 프로젝트 회고 KPT 방법론](https://velog.io/@habwa/%EB%8B%A8%EA%B8%B0-%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8-%ED%9A%8C%EA%B3%A0-KPT-%EB%B0%A9%EB%B2%95%EB%A1%A0)
