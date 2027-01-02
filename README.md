# 26w-w1-c2-01

## 공통과제 I : 웹 기반 프로젝트 (2인 1팀)

**목적:** 공통 과제를 함께 수행하며 웹 개발의 전체 흐름을 빠르게 익히고 협업에 적응하기

**결과물:** 기획부터 배포까지 완료된 웹 서비스와 관련 문서 일체

---

## 팀원

| 이름 | 학교 | GitHub | 역할 |
|---|---|---|---|
| 오현채 | 숙명여대 | https://github.com/ohc0224 | frontend |
| 전지호 | KAIST | https://github.com/elecball | backend |

---

## 기획안

- **주제:** 익명 배심원단이 일상의 고민을 투표로 결정하는 웹 서비스
- **목적:** 일상 속 선택의 부담을 줄이고 다른 사람의 결정에 참여하는 재미를 제공
- **핵심 기능:**
  - 고민과 선택지를 등록하고 배심원 수, 마감 시간 설정
  - 익명 배심원 3명을 기본 배정하고 배정 즉시 투표 가능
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
- [ ] 안건 등록: 제목·카테고리·상황·선택지 입력, 배심원 수·마감 설정
- [ ] 익명 배정: 기본 3명 배정, 참여 가능한 안건 무작위 배정 및 건너뛰기
- [ ] 블라인드 투표: 1인 1표, 추천 이유 작성 가능, 종료 전 득표 비공개
- [ ] 최종 판정: 정원 충족 또는 마감 시 최다 득표 선택지 추천, 동률 시 공동 추천
- [ ] 활동 기록: 작성·투표 내역과 개인별 판정 결과 조회
- [x] [배심원 성향 분석](docs/api.md#배심원-성향-분석) API · 선택지별 가중치(−10~+10)로 15표부터 전체 투표 분석, 기록 조회 및 대표 결과 설정
- [ ] [공감](docs/api.md#공감): 종료된 고민에 로그인 사용자당 한 번 공감 및 취소, 공감 수 공개
- [ ] 신고·차단: 고민 신고, 작성자 차단 및 해제

### 선택 기능

- [ ] 이미지 첨부: 안건 작성 시 사진 추가 및 삭제
- [ ] 재체험: 종료 안건에 다시 투표한 뒤 실제 결과와 비교
- [ ] 친구 초대: 배심원 참여 링크 생성 및 공유
- [ ] 결과 공유: 판정 이미지 카드 생성·저장·공유

---

### 신고·차단 연동

고민 상세와 결과 화면에서 고민 ID로 [신고·차단 API](docs/api.md#신고와-차단)를 호출한다. 두 작업을 함께 요청할 때는 신고 후 차단한다. 차단에 성공하면 해당 작성자의 다른 고민도 사라지므로 목록을 다시 조회한다. 내 활동에서 차단 목록을 조회하고 차단 ID로 해제한다.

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

[![핵심 테이블 ERD](docs/erd.svg)](docs/erd.svg)

[ERD 확대 보기](docs/erd.svg) · [테이블별 필드 및 제약조건](docs/db-schema.md)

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

# 루트에서 프론트엔드와 백엔드 의존성 설치
npm ci

# 실행
npm run dev

# 개별 실행 시 각각 별도 터미널에서 실행
npm run dev:frontend  # http://localhost:3000
npm run dev:backend   # http://localhost:8080
```

### 기술 스택

| 분류 | 사용 기술 |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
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
