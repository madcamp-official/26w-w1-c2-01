# DB 스키마

[API 명세](api.md) · MySQL / Prisma 설계안 · 8개 테이블

## ERD

[![전체 ERD · 테이블 8개와 관계 14개](erd.svg)](erd.svg)

화살표는 FK에서 참조 테이블로 향한다. PK는 기본 키, FK는 외래 키, UK는 고유 키다.

아래 SQL은 설명용이다. 실제 DB에는 [Prisma 초기 마이그레이션](../backend/prisma/migrations/20270101000000_init/migration.sql)을 적용한다. 시각은 UTC 기준이며, 사용자명 외 문자열 길이와 세션 저장 방식은 제안값이다.

## users · 사용자

`google_sub`는 대소문자 구분, `username`은 구분 없이 각각 고유하다. 아이디는 NULL일 때만 최초 등록하며 동일 값 재요청은 허용한다.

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

## sessions · 인증 세션

두 토큰 해시는 각각 고유하다. 갱신 시 해시와 만료 시각을 교체하고, 해지 시 API·소켓 인증을 차단한다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `user_id` | INT UNSIGNED | O | users 참조 |
| `access_token_hash` | BINARY(32) | O | 서비스 인증 쿠키의 토큰 해시 |
| `refresh_token_hash` | BINARY(32) | X | 갱신 기능 사용 시 갱신 토큰 해시 |
| `expires_at` | DATETIME(3) | O | 인증 토큰 만료 시각 |
| `refresh_expires_at` | DATETIME(3) | X | 갱신 토큰 만료 시각 |
| `revoked_at` | DATETIME(3) | X | 세션 해지 시각 |
| `created_at` | DATETIME(3) | O | 로그인 시각 |

```sql
CREATE TABLE sessions (
	id                   INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
	user_id              INT UNSIGNED   NOT NULL,
	access_token_hash    BINARY(32)     NOT NULL,
	refresh_token_hash   BINARY(32)     NULL,
	expires_at           DATETIME(3)    NOT NULL,
	refresh_expires_at   DATETIME(3)    NULL,
	revoked_at           DATETIME(3)    NULL,
	created_at           DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	FOREIGN KEY (user_id) REFERENCES users(id),

	UNIQUE (access_token_hash),
	UNIQUE (refresh_token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## decisions · 고민

제안 허용 시 WAITING, 그 외 VOTING으로 시작한다. CLOSED에서만 판정과 확정 시각을 저장한다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `author_id` | INT UNSIGNED | O | 작성자. users 참조 |
| `title` | VARCHAR(100) | O | 고민 제목 |
| `description` | TEXT | O | 상황 설명 |
| `allow_suggestion` | BOOLEAN | O | 첫 배심원의 선택지 제안 허용 여부 |
| `jury_size` | SMALLINT UNSIGNED | O | 배심원 정원. 기본 3, 1 이상 |
| `status` | ENUM | O | 상태 |
| `closes_at` | DATETIME(3) | O | 작성자가 설정한 마감 시각 |
| `closed_at` | DATETIME(3) | X | 실제 판정 확정 시각 |
| `verdict` | ENUM | X | 최종 판정 |
| `created_at` | DATETIME(3) | O | 등록 시각 |

```sql
CREATE TABLE decisions (
	id                 INT UNSIGNED        AUTO_INCREMENT PRIMARY KEY,
	author_id          INT UNSIGNED        NOT NULL,
	title              VARCHAR(100)        NOT NULL,
	description        TEXT                NOT NULL,
	allow_suggestion   BOOLEAN             NOT NULL,
	jury_size          SMALLINT UNSIGNED   NOT NULL DEFAULT 3,
	status             ENUM('WAITING', 'VOTING', 'CLOSED') NOT NULL,
	closes_at          DATETIME(3)         NOT NULL,
	closed_at          DATETIME(3)         NULL,
	verdict            ENUM('WINNER', 'JOINT', 'CONSENSUS', 'SINGLE', 'NO_VOTES') NULL,
	created_at         DATETIME(3)         NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	FOREIGN KEY (author_id) REFERENCES users(id),

	CHECK (jury_size >= 1),
	CHECK ((status = 'CLOSED' AND closed_at IS NOT NULL AND verdict IS NOT NULL)
		OR (status <> 'CLOSED' AND closed_at IS NULL AND verdict IS NULL)),

	INDEX (status, closes_at),
	INDEX (author_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## images · 첨부 이미지

작성자 소유의 미사용 이미지만 첨부한다. 첨부 시 순서 필수.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `uploader_id` | INT UNSIGNED | O | 업로더. users 참조 |
| `decision_id` | INT UNSIGNED | X | decisions 참조. 업로드 직후 NULL |
| `storage_key` | VARCHAR(512) | O | 파일 저장소의 고유 경로 |
| `position` | SMALLINT UNSIGNED | X | 첨부 순서 |
| `created_at` | DATETIME(3) | O | 업로드 시각 |

```sql
CREATE TABLE images (
	id            INT UNSIGNED        AUTO_INCREMENT PRIMARY KEY,
	uploader_id   INT UNSIGNED        NOT NULL,
	decision_id   INT UNSIGNED        NULL,
	storage_key   VARCHAR(512)        COLLATE utf8mb4_bin NOT NULL,
	position      SMALLINT UNSIGNED   NULL,
	created_at    DATETIME(3)         NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	FOREIGN KEY (uploader_id) REFERENCES users(id),
	FOREIGN KEY (decision_id) REFERENCES decisions(id),

	UNIQUE (storage_key),
	UNIQUE (decision_id, position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## matchings · 배심원 배정

배정 이력은 보존한다. 두 생성 열은 각각 고유하며 조건 미충족 시 NULL이다. 사용자당 활성 배정 1건, 고민당 제안권 1건만 허용한다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `decision_id` | INT UNSIGNED | O | decisions 참조 |
| `user_id` | INT UNSIGNED | O | 배심원. users 참조 |
| `status` | ENUM | O | 상태 |
| `suggestion_status` | ENUM | X | 첫 배심원의 제안권 상태 |
| `expires_at` | DATETIME(3) | O | 배정 만료 ≤ 고민 마감 |
| `created_at` | DATETIME(3) | O | 배정 시각 |
| `active_user_id` | INT UNSIGNED | X | 생성 열 · ACTIVE이면 user_id |
| `suggestion_decision_id` | INT UNSIGNED | O | 생성 열 · suggestion_status가 있으면 decision_id |

```sql
CREATE TABLE matchings (
	id                       INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
	decision_id              INT UNSIGNED   NOT NULL,
	user_id                  INT UNSIGNED   NOT NULL,
	status                   ENUM('ACTIVE', 'SKIPPED', 'EXPIRED', 'VOTED') NOT NULL,
	suggestion_status        ENUM('PENDING', 'PROPOSED', 'PASSED', 'EXPIRED') NULL,
	expires_at               DATETIME(3)    NOT NULL,
	created_at               DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	active_user_id           INT UNSIGNED   GENERATED ALWAYS AS
		(CASE WHEN status = 'ACTIVE' THEN user_id END) STORED,
	suggestion_decision_id   INT UNSIGNED   GENERATED ALWAYS AS
		(CASE WHEN suggestion_status IS NOT NULL THEN decision_id END) STORED,

	FOREIGN KEY (decision_id) REFERENCES decisions(id),
	FOREIGN KEY (user_id) REFERENCES users(id),

	UNIQUE (active_user_id),
	UNIQUE (suggestion_decision_id),
	UNIQUE (decision_id, id),
	UNIQUE (decision_id, id, user_id),

	INDEX (decision_id, status, expires_at),
	INDEX (user_id, status, decision_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## options · 선택지

초기 선택지 2개 이상, 첫 배심원 제안 최대 1개.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `decision_id` | INT UNSIGNED | O | decisions 참조 |
| `text` | VARCHAR(255) | O | 앞뒤 공백을 제거한 선택지 내용 |
| `position` | SMALLINT UNSIGNED | O | 선택지 표시 순서 |
| `proposed_by_matching_id` | INT UNSIGNED | X | 제안 배정 FK · 초기 후보는 NULL |
| `created_at` | DATETIME(3) | O | 선택지 생성 시각 |

```sql
CREATE TABLE options (
	id                        INT UNSIGNED        AUTO_INCREMENT PRIMARY KEY,
	decision_id               INT UNSIGNED        NOT NULL,
	text                      VARCHAR(255)        NOT NULL,
	position                  SMALLINT UNSIGNED   NOT NULL,
	proposed_by_matching_id   INT UNSIGNED        NULL,
	created_at                DATETIME(3)         NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	FOREIGN KEY (decision_id) REFERENCES decisions(id),
	FOREIGN KEY (decision_id, proposed_by_matching_id)
		REFERENCES matchings(decision_id, id),

	UNIQUE (decision_id, text),
	UNIQUE (decision_id, proposed_by_matching_id),
	UNIQUE (decision_id, position),
	UNIQUE (proposed_by_matching_id),
	UNIQUE (decision_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## votes · 투표

고민당 1인 1표. 제출 후 수정 불가, 종료 전 타인의 선택·이유 비공개.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `decision_id` | INT UNSIGNED | O | decisions 참조 |
| `user_id` | INT UNSIGNED | O | 투표자. users 참조 |
| `matching_id` | INT UNSIGNED | O | 투표에 사용한 matchings 참조 |
| `option_id` | INT UNSIGNED | O | 선택한 options 참조 |
| `reason` | VARCHAR(500) | X | 익명 추천 이유 |
| `created_at` | DATETIME(3) | O | 투표 제출 시각 |

```sql
CREATE TABLE votes (
	id            INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
	decision_id   INT UNSIGNED   NOT NULL,
	user_id       INT UNSIGNED   NOT NULL,
	matching_id   INT UNSIGNED   NOT NULL,
	option_id     INT UNSIGNED   NOT NULL,
	reason        VARCHAR(500)   NULL,
	created_at    DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	FOREIGN KEY (decision_id, matching_id, user_id)
		REFERENCES matchings(decision_id, id, user_id),
	FOREIGN KEY (decision_id, option_id)
		REFERENCES options(decision_id, id),

	UNIQUE (decision_id, user_id),
	UNIQUE (decision_id, matching_id, user_id),
	UNIQUE (matching_id),

	INDEX (decision_id, option_id),
	INDEX (user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## notifications · 알림

제목은 고민에서, 문구는 알림 유형에서 가져온다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `user_id` | INT UNSIGNED | O | 수신자. users 참조 |
| `decision_id` | INT UNSIGNED | O | 판정된 고민. decisions 참조 |
| `type` | ENUM | O | 알림 유형 |
| `read_at` | DATETIME(3) | X | 최초 읽은 시각. 미확인 시 NULL |
| `created_at` | DATETIME(3) | O | 판정과 함께 저장한 시각 |

```sql
CREATE TABLE notifications (
	id            INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
	user_id       INT UNSIGNED   NOT NULL,
	decision_id   INT UNSIGNED   NOT NULL,
	type          ENUM('decision:completed', 'vote:completed', 'suggestion:won') NOT NULL,
	read_at       DATETIME(3)    NULL,
	created_at    DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	FOREIGN KEY (user_id) REFERENCES users(id),
	FOREIGN KEY (decision_id) REFERENCES decisions(id),

	UNIQUE (user_id, decision_id, type),

	INDEX (user_id, id),
	INDEX (user_id, read_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## 복합 외래 키

| 참조하는 컬럼 | 참조 대상의 UNIQUE 키 | 방지하는 오류 |
|---|---|---|
| options(decision_id, proposed_by_matching_id) | matchings(decision_id, id) | 다른 고민의 배정으로 제안 |
| votes(decision_id, matching_id, user_id) | matchings(decision_id, id, user_id) | 다른 배심원이나 다른 고민의 배정으로 투표 |
| votes(decision_id, option_id) | options(decision_id, id) | 다른 고민의 선택지에 투표 |

## 배정과 판정

요청 처리 중에만 고민 행을 `SELECT ... FOR UPDATE`로 잠근다. 마감 여부를 먼저 확인하고 만료된 배정을 정리한다.

| 작업 | 처리 규칙 |
|---|---|
| 배정 | 본인 작성·건너뜀·투표 완료 제외. WAITING은 첫 배심원만, VOTING은 투표 수 + 유효 배정 수 < 정원일 때만 배정 |
| 제안·포기 | ACTIVE 및 PENDING 확인 → PROPOSED 또는 PASSED → VOTING. 투표 자격 유지 |
| 건너뜀·만료 | 자리 반환. 미사용 제안권은 EXPIRED 처리 후 기존 후보로 투표 시작, 제안권 이양 없음 |
| 투표 | VOTING에서 유효한 본인 배정과 후보 확인 → 표 저장 및 VOTED 전환 |
| 종료 | 정원 충족 또는 마감 시 한 번만 판정. 남은 ACTIVE·PENDING은 EXPIRED 처리 |
| 알림 | 판정과 함께 저장 → 커밋 후 `/api/socket` 전송. 재접속 시 REST 조회 |

### 판정 우선순위

| 조건 | decisions.verdict | 추천 대상 |
|---|---|---|
| 0표 | NO_VOTES | 없음 |
| 1표 | SINGLE | 유일한 득표 후보 |
| 최다 득표 동률 | JOINT | 공동 1위 전부 |
| 정원 미달, 2표 이상, 단독 1위 | CONSENSUS | 최다 득표 후보 |
| 정원 충족, 단독 1위 | WINNER | 최다 득표 후보 |

득표는 선택지 기준으로 집계해 0표 후보도 포함한다. 마지막 표는 해당 고민의 최대 `votes.id`다. 참여 성과와 알림 유형은 [API 명세](api.md#참여-성과)를 따른다.
