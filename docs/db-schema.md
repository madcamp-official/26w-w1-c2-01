# DB 스키마

[API 명세](api.md) · MySQL / Prisma 설계안 · 13개 테이블

## ERD

[![핵심 테이블 ERD · 신고·차단·공감·성향은 아래 표 참조](erd.svg)](erd.svg)

화살표는 FK에서 참조 테이블로 향한다. PK는 기본 키, FK는 외래 키, UK는 고유 키다.

아래 SQL은 설명용이다. 실제 DB에는 [Prisma 마이그레이션](../backend/prisma/migrations)을 순서대로 적용한다. 시각은 UTC 기준이다.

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

등록 즉시 VOTING으로 시작한다. CLOSED에서만 판정과 확정 시각을 저장한다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `author_id` | INT UNSIGNED | O | 작성자. users 참조 |
| `title` | VARCHAR(100) | O | 고민 제목 |
| `description` | TEXT | O | 상황 설명 |
| `category` | ENUM | O | FOOD, FASHION, LEISURE, SHOPPING, CAREER, RELATIONSHIP, ETC · 기본 ETC |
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
	category           ENUM('FOOD', 'FASHION', 'LEISURE', 'SHOPPING', 'CAREER', 'RELATIONSHIP', 'ETC') NOT NULL DEFAULT 'ETC',
	jury_size          SMALLINT UNSIGNED   NOT NULL DEFAULT 3,
	status             ENUM('VOTING', 'CLOSED') NOT NULL,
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

배정 이력은 보존한다. 생성 열 active_user_id는 ACTIVE일 때만 user_id를 저장해 사용자당 활성 배정을 1건으로 제한한다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `decision_id` | INT UNSIGNED | O | decisions 참조 |
| `user_id` | INT UNSIGNED | O | 배심원. users 참조 |
| `status` | ENUM | O | 상태 |
| `expires_at` | DATETIME(3) | O | 배정 만료 ≤ 고민 마감 |
| `created_at` | DATETIME(3) | O | 배정 시각 |
| `active_user_id` | INT UNSIGNED | X | 생성 열 · ACTIVE이면 user_id |

```sql
CREATE TABLE matchings (
	id                       INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
	decision_id              INT UNSIGNED   NOT NULL,
	user_id                  INT UNSIGNED   NOT NULL,
	status                   ENUM('ACTIVE', 'SKIPPED', 'EXPIRED', 'VOTED') NOT NULL,
	expires_at               DATETIME(3)    NOT NULL,
	created_at               DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	active_user_id           INT UNSIGNED   GENERATED ALWAYS AS
		(CASE WHEN status = 'ACTIVE' THEN user_id END) STORED,

	FOREIGN KEY (decision_id) REFERENCES decisions(id),
	FOREIGN KEY (user_id) REFERENCES users(id),

	UNIQUE (active_user_id),
	UNIQUE (decision_id, id),
	UNIQUE (decision_id, id, user_id),

	INDEX (decision_id, status, expires_at),
	INDEX (user_id, status, decision_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## options · 선택지

작성자가 등록한 서로 다른 선택지 2개 이상을 저장한다. 등록 후에는 변경할 수 없다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | INT UNSIGNED | O | PK · 자동 증가 |
| `decision_id` | INT UNSIGNED | O | decisions 참조 |
| `text` | VARCHAR(255) | O | 앞뒤 공백을 제거한 선택지 내용 |
| `position` | SMALLINT UNSIGNED | O | 선택지 표시 순서 |
| `created_at` | DATETIME(3) | O | 선택지 생성 시각 |

```sql
CREATE TABLE options (
	id                        INT UNSIGNED        AUTO_INCREMENT PRIMARY KEY,
	decision_id               INT UNSIGNED        NOT NULL,
	text                      VARCHAR(255)        NOT NULL,
	position                  SMALLINT UNSIGNED   NOT NULL,
	created_at                DATETIME(3)         NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

	FOREIGN KEY (decision_id) REFERENCES decisions(id),

	UNIQUE (decision_id, text),
	UNIQUE (decision_id, position),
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
	type          ENUM('decision:completed', 'vote:completed') NOT NULL,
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
| votes(decision_id, matching_id, user_id) | matchings(decision_id, id, user_id) | 다른 배심원이나 다른 고민의 배정으로 투표 |
| votes(decision_id, option_id) | options(decision_id, id) | 다른 고민의 선택지에 투표 |

## 배정과 판정

요청 처리 중에만 고민 행을 `SELECT ... FOR UPDATE`로 잠근다. 마감 여부를 먼저 확인하고 만료된 배정을 정리한다.

| 작업 | 처리 규칙 |
|---|---|
| 배정 | 본인 작성·건너뜀·투표 완료 제외. VOTING은 투표 수 + 유효 배정 수 < 정원일 때만 배정 |
| 건너뜀·만료 | 배정 상태를 SKIPPED 또는 EXPIRED로 변경하고 자리를 반환한다. |
| 투표 | VOTING에서 유효한 본인 배정과 후보 확인 → 표 저장 및 VOTED 전환 |
| 종료 | 정원 충족 또는 마감 시 한 번만 판정. 남은 ACTIVE 배정은 EXPIRED 처리 |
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

## reports · 신고와 author_blocks · 작성자 차단

| 테이블 | 필드 | 타입 | 필수 | 설명 |
|---|---|---|:---:|---|
| 공통 | id | INT UNSIGNED | O | PK |
| 공통 | decision_id | INT UNSIGNED | O | 대상 고민 FK |
| 공통 | created_at | DATETIME(3) | O | 등록 시각 |
| reports | reporter_id | INT UNSIGNED | O | 신고자 FK |
| reports | reason | ENUM | O | 신고 사유 |
| reports | detail | VARCHAR(500) | X | 상세 설명 |
| author_blocks | blocker_id | INT UNSIGNED | O | 차단한 사용자 FK |
| author_blocks | author_id | INT UNSIGNED | O | 차단된 작성자 FK |

```sql
CREATE TABLE `reports` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `reporter_id` INTEGER UNSIGNED NOT NULL,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `reason` ENUM('SPAM', 'ABUSE', 'SEXUAL', 'VIOLENCE', 'PRIVACY', 'OTHER') NOT NULL,
    `detail` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `reports_decision_id_created_at_idx`(`decision_id`, `created_at`),
    UNIQUE INDEX `reports_reporter_id_decision_id_key`(`reporter_id`, `decision_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `author_blocks` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `blocker_id` INTEGER UNSIGNED NOT NULL,
    `author_id` INTEGER UNSIGNED NOT NULL,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `author_blocks_blocker_id_author_id_key`(`blocker_id`, `author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `reports` ADD CONSTRAINT `reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `reports` ADD CONSTRAINT `reports_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `author_blocks` ADD CONSTRAINT `author_blocks_blocker_id_fkey` FOREIGN KEY (`blocker_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `author_blocks` ADD CONSTRAINT `author_blocks_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `author_blocks` ADD CONSTRAINT `author_blocks_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;


```

## decision_likes · 종료 고민 공감

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| id | INT UNSIGNED | O | PK |
| user_id | INT UNSIGNED | O | 공감한 사용자 FK |
| decision_id | INT UNSIGNED | O | 종료된 고민 FK |
| created_at | DATETIME(3) | O | 공감 시각 |

```sql
CREATE TABLE `decision_likes` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `decision_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `decision_likes_decision_id_idx`(`decision_id`),
    UNIQUE INDEX `decision_likes_user_id_decision_id_key`(`user_id`, `decision_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `decision_likes` ADD CONSTRAINT `decision_likes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `decision_likes` ADD CONSTRAINT `decision_likes_decision_id_fkey` FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

```

## personality_analyses · 성향 기록

| 필드 | 타입 | 설명 |
|---|---|---|
| id | INT UNSIGNED | 분석 ID (PK) |
| user_id | INT UNSIGNED | 사용자 (FK) |
| mbti | CHAR(4) | 성향 코드 |
| title | VARCHAR(50) | 칭호 |
| scores | JSON | E·S·T·J 점수 |
| description | TEXT | 성향 설명 |
| traits | JSON | 특징 3개 |
| vote_count | INT UNSIGNED | 분석한 누적 투표 수 |
| last_vote_id | INT UNSIGNED | 집계 시점의 마지막 투표 ID |
| created_at | DATETIME(3) | 분석 시각 |

## personality_profiles · 대표 성향 및 중복 요청 방지

| 필드 | 타입 | 설명 |
|---|---|---|
| user_id | INT UNSIGNED | 사용자 (PK, FK) |
| analysis_id | INT UNSIGNED | 대표 분석 (FK, 미설정 시 NULL) |
| lock_token | CHAR(36) | 진행 중인 요청 식별자 |
| locked_until | DATETIME(3) | 잠금 만료 시각 |

```sql
CREATE TABLE `personality_analyses` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `mbti` CHAR(4) NOT NULL,
    `title` VARCHAR(50) NOT NULL,
    `scores` JSON NOT NULL,
    `description` TEXT NOT NULL,
    `traits` JSON NOT NULL,
    `vote_count` INTEGER UNSIGNED NOT NULL,
    `last_vote_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `personality_analyses_user_id_vote_count_key`(`user_id`, `vote_count`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `personality_profiles` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `analysis_id` INTEGER UNSIGNED NULL,
    `lock_token` CHAR(36) NULL,
    `locked_until` DATETIME(3) NULL,

    UNIQUE INDEX `personality_profiles_analysis_id_key`(`analysis_id`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `personality_analyses` ADD CONSTRAINT `personality_analyses_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `personality_profiles` ADD CONSTRAINT `personality_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `personality_profiles` ADD CONSTRAINT `personality_profiles_analysis_id_fkey` FOREIGN KEY (`analysis_id`) REFERENCES `personality_analyses`(`id`) ON DELETE SET NULL ON UPDATE RESTRICT;
```

## 선택지 가중치

| 테이블 | 필드 | 타입 | 필수 | 설명 |
|---|---|---|:---:|---|
| decisions | weight_due_at | DATETIME(3) | X | 가중치 계산 또는 재시도 예정 시각 |
| options | weight_e | TINYINT | X | E(+) / I(−) |
| options | weight_s | TINYINT | X | S(+) / N(−) |
| options | weight_t | TINYINT | X | T(+) / F(−) |
| options | weight_j | TINYINT | X | J(+) / P(−) |

각 가중치는 −10~+10 정수다. NULL은 계산 전, 0은 중립이다. 투표와 선택지를 연결해 사용자별로 합산한다.

```sql
ALTER TABLE options
    ADD weight_e TINYINT NULL,
    ADD weight_s TINYINT NULL,
    ADD weight_t TINYINT NULL,
    ADD weight_j TINYINT NULL;

ALTER TABLE decisions
    ADD weight_due_at DATETIME(3) NULL,
    ADD INDEX decisions_weight_due_at_idx (weight_due_at);
```
