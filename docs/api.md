# API 명세서

구현 전 설계안. 요청 경로는 프론트엔드 기준 상대 경로다.

## API 목록

| 구분 | Method | Endpoint | 기능 | 구현 여부(O/X) |
|---|---|---|---|:---:|
| 인증 | GET | `/api/auth/google` | [구글 로그인 요청](#구글-로그인-요청) | O |
| 인증 | GET | `/api/auth/google/callback` | [구글 인증 결과 처리 및 사용자 등록](#google-인증-결과-처리-및-사용자-등록) | O |
| 인증 | POST | `/api/auth/logout` | [로그아웃](#로그아웃) | O |
| 인증 | POST | `/api/auth/refresh` | [서비스 토큰 갱신 (필요 시)](#서비스-토큰-갱신-필요-시) | O |
| 사용자 | GET | `/api/users/me` | [현재 로그인한 사용자 정보 조회](#현재-로그인한-사용자-정보-조회) | O |
| 사용자 | GET | `/api/users/duplication?username=test` | [아이디 중복 확인](#아이디-중복-확인) | O |
| 사용자 | PUT | `/api/users/me/username` | [아이디 최초 등록](#아이디-최초-등록) | O |
| 고민 | POST | `/api/decisions` | [고민 등록](#고민-등록) | O |
| 고민 | GET | `/api/decisions` | [고민 목록 조회](#고민-목록-조회) | O |
| 고민 | GET | `/api/decisions/{id}` | [고민 상세 조회](#고민-상세-조회) | O |
| 이미지 | POST | `/api/images` | [이미지 업로드](#이미지-업로드) | O |
| 이미지 | GET | `/api/images/{id}` | [이미지 조회](#이미지-조회) | O |
| 이미지 | DELETE | `/api/images/{id}` | [미첨부 이미지 삭제](#미첨부-이미지-삭제) | O |
| 매칭 | POST | `/api/matching` | [참여 가능한 고민 배정](#참여-가능한-고민-배정) | O |
| 매칭 | POST | `/api/matching/{id}/skip` | [배정된 고민 건너뛰기](#배정된-고민-건너뛰기) | O |
| 선택지 | POST | `/api/decisions/{id}/suggestion` | [추가 선택지 제안](#추가-선택지-제안) | O |
| 선택지 | POST | `/api/decisions/{id}/suggestion/skip` | [선택지 제안 권한 포기](#선택지-제안-권한-포기) | O |
| 투표 | POST | `/api/decisions/{id}/votes` | [투표 제출 및 추천 이유 등록](#투표-제출-및-추천-이유-등록) | O |
| 투표 | GET | `/api/decisions/{id}/status` | [참여 인원 및 투표 진행 상태 조회](#참여-인원-및-투표-진행-상태-조회) | O |
| 결과 | GET | `/api/decisions/{id}/result` | [최종 투표 결과 및 참여 성과 조회](#최종-투표-결과-및-참여-성과-조회) | O |
| 활동 | GET | `/api/users/me/decisions` | [내가 등록한 고민 조회](#내가-등록한-고민-조회) | O |
| 활동 | GET | `/api/users/me/votes` | [내가 참여한 투표 기록 조회](#내가-참여한-투표-기록-조회) | O |
| 알림 | GET | `/api/notifications` | [알림 목록 조회](#알림-목록-조회) | O |
| 알림 | GET | `/api/notifications/unread-count` | [읽지 않은 알림 개수 조회](#읽지-않은-알림-개수-조회) | O |
| 알림 | PATCH | `/api/notifications/{id}/read` | [알림 읽음 처리](#알림-읽음-처리) | O |
| 알림 | PATCH | `/api/notifications/read-all` | [전체 알림 읽음 처리](#전체-알림-읽음-처리) | O |

[WebSocket 실시간 알림](#실시간-알림)

## 공통

경로의 `{id}`와 요청·응답의 모든 내부 ID는 정수형이다.

- 시간은 UTC ISO 8601 형식이다.
- 로그인과 콜백은 브라우저 이동으로 처리한다. 나머지 요청은 서비스 인증 쿠키를 사용한다. 갱신은 갱신 쿠키를 사용한다.
- 요청 본문은 JSON이 기본이다. 이미지 업로드는 multipart/form-data를 사용한다. 본문 표시가 없는 요청은 빈 본문으로 보낸다.

**오류 응답**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `error.code` | string | O | 오류 식별 코드 |
| `error.message` | string | O | 사용자 안내 문구 |

#### 잘못된 요청: `400 Bad Request`

```json
{"error": {"code": "INVALID_REQUEST", "message": "요청값을 확인해 주세요."}}
```

#### 미로그인 또는 인증 만료: `401 Unauthorized`

```json
{"error": {"code": "UNAUTHENTICATED", "message": "로그인이 필요합니다."}}
```

#### 접근 권한 없음: `403 Forbidden`

```json
{"error": {"code": "FORBIDDEN", "message": "접근 권한이 없습니다."}}
```

#### 대상 없음: `404 Not Found`

```json
{"error": {"code": "NOT_FOUND", "message": "요청한 대상을 찾을 수 없습니다."}}
```

#### 서버 오류: `500 Internal Server Error`

```json
{"error": {"code": "INTERNAL_SERVER_ERROR", "message": "처리 중 오류가 발생했습니다."}}
```

## 인증

### 구글 로그인 요청

`GET /api/auth/google`

브라우저에서 이 경로로 이동한다. 서버는 state와 PKCE 검증값을 10분간 HttpOnly 쿠키에 보관한다.

#### 구글 인증 화면으로 이동: `302 Found`

```http
Location: https://accounts.google.com/o/oauth2/v2/auth?...
```

#### Google OAuth 환경 변수가 없는 경우: `503 Service Unavailable`

```json
{"error": {"code": "OAUTH_NOT_CONFIGURED", "message": "Google 로그인 설정이 필요합니다."}}
```

### Google 인증 결과 처리 및 사용자 등록

`GET /api/auth/google/callback`

Google 인증 후 브라우저가 돌아오는 경로다. 서버는 state와 인증 결과를 검증하고 구글 계정 식별자(sub)로 사용자를 조회한다. 최초 로그인 시 사용자 레코드를 생성한다.

**콜백 쿼리**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `state` | string | O | 로그인 요청과 대조할 값 |
| `code` | string | X | 승인 시 필수인 일회용 인증 코드 |
| `error` | string | X | 거절 또는 실패 시 구글이 전달한 오류 |

#### 가입 또는 로그인 성공: `302 Found`

인증 쿠키(15분)와 갱신 쿠키(14일)를 설정하고 홈으로 이동한다. 두 쿠키에 HttpOnly와 SameSite=Lax를 적용하며 HTTPS 환경에서는 Secure도 적용한다.

```http
Location: /
Set-Cookie: accessToken=<token>; Path=/api; HttpOnly; Secure; SameSite=Lax
Set-Cookie: refreshToken=<token>; Path=/api/auth; HttpOnly; Secure; SameSite=Lax
```

#### 사용자가 로그인을 취소한 경우: `302 Found`

```http
Location: /login?error=access_denied
```

#### state 불일치 또는 인증 코드 오류: `400 Bad Request`

```json
{"error": {"code": "INVALID_CALLBACK", "message": "로그인을 다시 시도해 주세요."}}
```

### 로그아웃

`POST /api/auth/logout`

서비스 세션을 종료하고 인증·갱신 쿠키를 삭제한다.

#### 로그아웃 완료 또는 이미 로그아웃된 경우: `204 No Content`

### 서비스 토큰 갱신

`POST /api/auth/refresh`

갱신 쿠키를 확인하고 인증·갱신 쿠키를 모두 교체한다. 이전 토큰은 즉시 만료된다.

#### 인증 쿠키 재발급 성공: `204 No Content`

#### 갱신 쿠키가 없거나 만료된 경우: `401 Unauthorized`

```json
{"error": {"code": "REFRESH_EXPIRED", "message": "다시 로그인해 주세요."}}
```

## 사용자

### 현재 로그인한 사용자 정보 조회

`GET /api/users/me`

로그인 후 `username`이 null이면 아이디 등록 화면으로, 값이 있으면 메인 화면으로 이동한다.

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 서비스 내부 사용자 ID |
| `username` | string/null | O | 최초 등록 후 변경 불가한 서비스 아이디 |

#### 아이디 등록 전: `200 OK`

```json
{"id": 1, "username": null}
```

#### 아이디 등록 후: `200 OK`

```json
{"id": 1, "username": "jury_01"}
```

### 아이디 중복 확인

`GET /api/users/duplication?username=test`

**쿼리**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `username` | string | O | 영문·숫자·밑줄 3~20자, 대소문자 구분 없이 중복 검사 |

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `available` | boolean | O | 사용 가능하면 true, 중복이면 false |

#### 사용 가능한 경우: `200 OK`

```json
{"available": true}
```

#### 이미 사용 중인 경우: `200 OK`

```json
{"available": false}
```

### 아이디 최초 등록

`PUT /api/users/me/username`

계정당 한 번만 등록할 수 있다. 저장할 때 중복을 다시 검사한다.

**요청 및 응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `username` | string | O | 등록할 아이디. 중복 확인과 동일한 형식 |

**요청 본문**

```json
{"username": "test"}
```

#### 최초 등록 또는 같은 아이디로 재요청한 경우: `200 OK`

```json
{"username": "test"}
```

#### 다른 사용자가 먼저 등록한 경우: `409 Conflict`

```json
{"error": {"code": "USERNAME_TAKEN", "message": "이미 사용 중인 아이디입니다."}}
```

#### 등록된 아이디를 변경하려는 경우: `409 Conflict`

```json
{"error": {"code": "USERNAME_LOCKED", "message": "등록한 아이디는 변경할 수 없습니다."}}
```

### 중복 확인 및 등록 공통 오류

#### 아이디가 누락되었거나 형식이 잘못된 경우: `400 Bad Request`

```json
{"error": {"code": "INVALID_USERNAME", "message": "아이디는 영문, 숫자, 밑줄로 3~20자까지 입력해 주세요."}}
```

## 고민

### 고민 등록

`POST /api/decisions`

이미지가 있으면 먼저 업로드하고 반환된 ID를 전달한다.

**요청 본문**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `title` | string | O | 앞뒤 공백 제거 후 1~100자 |
| `description` | string | O | 빈 문자열 불가, UTF-8 최대 65,535바이트 |
| `options` | string[] | O | 서로 다른 선택지 2개 이상, 각 1~255자 |
| `allowSuggestion` | boolean | O | 첫 배심원의 제안 허용 여부 |
| `jurySize` | integer | X | 배심원 정원 1~65,535명, 기본 3명 |
| `closesAt` | string | O | 현재보다 미래인 마감 시각 |
| `imageIds` | integer[] | X | 본인이 업로드한 이미지 ID 목록 |

```json
{
  "title": "비 오는 주말에 뭘 할까요?",
  "description": "실내에서 두 시간 정도 보내고 싶어요.",
  "options": ["전시 관람", "영화 보기"],
  "allowSuggestion": true,
  "jurySize": 3,
  "closesAt": "2027-02-01T12:00:00Z",
  "imageIds": [1]
}
```

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 생성한 고민 ID |
| `status` | string | O | 제안 허용 시 WAITING, 불허 시 VOTING |

#### 고민 등록 성공: `201 Created`

```json
{"id": 1, "status": "WAITING"}
```

#### 선택지가 부족하거나 중복된 경우: `400 Bad Request`

```json
{"error": {"code": "INVALID_OPTIONS", "message": "서로 다른 선택지를 2개 이상 입력해 주세요."}}
```

#### 본인 소유의 미사용 이미지가 아닌 경우: `400 Bad Request`

```json
{"error": {"code": "INVALID_IMAGE", "message": "첨부할 수 없는 이미지입니다."}}
```

고민과 선택지 저장, 이미지 연결은 한 트랜잭션으로 처리한다.

### 고민 목록 조회

`GET /api/decisions`

최신 ID부터 조회한다. 마지막 페이지의 `nextCursor`는 null이다. 목록 조회로 배심원이 배정되지는 않는다. 작성자와 후보별 득표 수는 공개하지 않는다.

목록·상세·진행 상태 조회에서 마감 시각이 지난 고민은 `CLOSED`로 표시한다. 조회 요청은 판정을 저장하지 않는다.

**쿼리**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `cursor` | string | X | 이전 응답의 nextCursor. 첫 조회는 생략 |
| `limit` | integer | X | 1~100개, 기본 20개 |
| `status` | string | X | WAITING, VOTING, CLOSED 중 하나. 생략하면 전체 조회 |

**items 항목**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `status` | string | O | WAITING 제안 대기, VOTING 투표 중, CLOSED 종료 |
| `voteCount` | integer | O | 제출된 투표 수 |
| `jurySize` | integer | O | 배심원 정원 |
| `closesAt` | string | O | 마감 시각 |

#### 목록 조회 성공: `200 OK`

```json
{
  "items": [
    {
      "id": 1,
      "title": "비 오는 주말에 뭘 할까요?",
      "status": "VOTING",
      "voteCount": 1,
      "jurySize": 3,
      "closesAt": "2027-02-01T12:00:00Z"
    }
  ],
  "nextCursor": null
}
```

### 고민 상세 조회

`GET /api/decisions/{id}`

작성자, 유효한 배정을 가진 배심원, 제안자, 투표자만 조회할 수 있다. 그 외 사용자는 `403 FORBIDDEN`, 존재하지 않는 고민은 `404 NOT_FOUND`를 반환한다.

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `status` | string | O | WAITING 제안 대기, VOTING 투표 중, CLOSED 종료 |
| `voteCount` | integer | O | 제출된 투표 수 |
| `jurySize` | integer | O | 배심원 정원 |
| `closesAt` | string | O | 마감 시각 |
| `description` | string | O | 상황 설명 |
| `imageUrls` | string[] | O | 첨부 이미지 경로 |
| `allowSuggestion` | boolean | O | 제안 허용 여부 |
| `options` | object[] | O | 선택지 목록 |
| `options[].id` | integer | O | 선택지 ID |
| `options[].text` | string | O | 선택지 내용 |
| `myOptionId` | integer/null | O | 나의 선택지 ID, 미투표 시 null |

#### 상세 조회 성공: `200 OK`

```json
{
  "id": 1,
  "title": "비 오는 주말에 뭘 할까요?",
  "status": "VOTING",
  "voteCount": 1,
  "jurySize": 3,
  "closesAt": "2027-02-01T12:00:00Z",
  "description": "실내에서 두 시간 정도 보내고 싶어요.",
  "imageUrls": ["/api/images/1"],
  "allowSuggestion": true,
  "options": [
    {"id": 1, "text": "전시 관람"},
    {"id": 2, "text": "영화 보기"},
    {"id": 3, "text": "북카페 가기"}
  ],
  "myOptionId": null
}
```

## 이미지

### 이미지 업로드

`POST /api/images`

**multipart/form-data**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `file` | binary | O | JPEG·PNG·WebP 한 장, 최대 5 MiB 및 2,500만 픽셀 |

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 고민 등록에 사용할 이미지 ID |
| `url` | string | O | 이미지 경로 |

#### 이미지 업로드 성공: `201 Created`

```json
{"id": 1, "url": "/api/images/1"}
```

#### file 누락 또는 여러 파일 전송: `400 Bad Request`

```json
{"error": {"code": "INVALID_REQUEST", "message": "file 필드에 이미지 한 장을 첨부해 주세요."}}
```

#### 용량 초과: `413 Payload Too Large`

```json
{"error": {"code": "IMAGE_TOO_LARGE", "message": "이미지는 5 MiB 이하만 업로드할 수 있습니다."}}
```

#### 지원하지 않는 형식, 손상된 이미지 또는 픽셀 제한 초과: `415 Unsupported Media Type`

```json
{"error": {"code": "UNSUPPORTED_IMAGE", "message": "지원하지 않는 이미지 형식입니다."}}
```

### 이미지 조회

`GET /api/images/{id}`

첨부 전에는 업로더만, 첨부 후에는 고민 상세 조회 권한이 있는 사용자만 열 수 있다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 업로드 응답의 이미지 ID |

#### 조회 성공: `200 OK`

`Content-Type: image/webp` 형식의 이미지 파일을 반환한다. 긴 변은 최대 1,600px이다.

#### 잘못된 이미지 ID: `400 Bad Request`

```json
{"error": {"code": "INVALID_REQUEST", "message": "이미지 ID를 확인해 주세요."}}
```

#### 조회 권한 없음: `403 Forbidden`

```json
{"error": {"code": "FORBIDDEN", "message": "접근 권한이 없습니다."}}
```

#### 이미지 또는 파일 없음: `404 Not Found`

```json
{"error": {"code": "NOT_FOUND", "message": "이미지를 찾을 수 없습니다."}}
```

### 미첨부 이미지 삭제

`DELETE /api/images/{id}`

본인이 올린 미첨부 이미지만 삭제한다.

#### 삭제 성공: `204 No Content`

#### 없거나 다른 사용자의 이미지: `404 Not Found`

```json
{"error":{"code":"NOT_FOUND","message":"이미지를 찾을 수 없습니다."}}
```

#### 이미 첨부된 이미지: `409 Conflict`

```json
{"error":{"code":"IMAGE_ATTACHED","message":"이미 등록한 고민의 이미지는 삭제할 수 없습니다."}}
```

## 매칭

### 참여 가능한 고민 배정

`POST /api/matching`

참여자가 부족하거나 마감이 임박한 고민을 우선 배정한다. 본인 작성·투표·건너뛰기 항목은 제외한다.

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 매칭 ID |
| `decisionId` | integer | O | 배정된 고민 ID |
| `expiresAt` | string | O | 배정 만료 시각 |
| `canSuggest` | boolean | O | 선택지 제안 가능 여부 |
| `canVote` | boolean | O | 투표 가능 여부 |

#### 신규 배정: `201 Created`

```json
{
  "id": 1,
  "decisionId": 1,
  "expiresAt": "2027-02-01T11:05:00Z",
  "canSuggest": true,
  "canVote": false
}
```

#### 기존 배정으로 복귀: `200 OK`

```json
{
  "id": 1,
  "decisionId": 1,
  "expiresAt": "2027-02-01T11:05:00Z",
  "canSuggest": false,
  "canVote": true
}
```

#### 배정 가능한 고민 없음: `204 No Content`

### 배정된 고민 건너뛰기

`POST /api/matching/{id}/skip`

건너뛰면 해당 배정의 투표 자격을 잃는다. 첫 배심원이 제안 전에 건너뛰거나 배정이 만료되면 제안권은 다음 배심원에게 넘어가지 않는다. 고민 마감 전이면 기존 선택지를 확정하고 `WAITING`에서 `VOTING`으로 전환한다.

#### 건너뛰기 성공: `204 No Content`

### 매칭·선택지·투표 공통 오류

#### 건너뛰기 또는 투표 요청 시 배정이 만료된 경우: `410 Gone`

```json
{"error": {"code": "MATCHING_EXPIRED", "message": "배정이 만료되었습니다."}}
```

#### 고민이 이미 종료된 경우: `410 Gone`

```json
{"error": {"code": "DECISION_CLOSED", "message": "이미 종료된 고민입니다."}}
```

## 선택지

제안을 허용한 고민의 첫 배심원만 선택지 한 개를 추가하거나 제안권을 포기할 수 있다. 서버는 두 요청 모두 처리 시점에 권한과 배정 만료 시각을 확인한다. 이후 배심원에게는 `canSuggest: false`를 반환한다.

### 추가 선택지 제안

`POST /api/decisions/{id}/suggestion`

**요청 본문**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `text` | string | O | 새 선택지 내용 |

```json
{"text": "북카페 가기"}
```

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `status` | string | O | 확정 후 VOTING |
| `options` | object[] | O | 선택지 목록 |
| `options[].id` | integer | O | 선택지 ID |
| `options[].text` | string | O | 선택지 내용 |

#### 선택지 추가 및 투표 시작: `201 Created`

```json
{
  "status": "VOTING",
  "options": [
    {"id": 1, "text": "전시 관람"},
    {"id": 2, "text": "영화 보기"},
    {"id": 3, "text": "북카페 가기"}
  ]
}
```

서버는 선택지를 저장하기 직전에 같은 트랜잭션에서 고민 상태와 제안 권한을 다시 확인한다. 여러 조건이 겹치면 아래 순서대로 오류를 반환한다.

#### 마감 시각에 도달했거나 이미 종료된 경우: `410 Gone`

```json
{"error": {"code": "DECISION_CLOSED", "message": "이미 종료된 고민입니다."}}
```

#### 첫 배심원이 아닌 경우: `403 Forbidden`

```json
{"error": {"code": "NOT_FIRST_JUROR", "message": "첫 번째 배심원만 제안 권한을 사용할 수 있습니다."}}
```

#### 첫 배심원이 건너뛰거나 배정 시간 초과로 제안권을 잃은 경우: `410 Gone`

```json
{"error": {"code": "SUGGESTION_EXPIRED", "message": "선택지 제안 권한이 만료되었습니다."}}
```

#### 제안 또는 포기가 이미 처리됐거나 제안을 허용하지 않은 경우: `409 Conflict`

```json
{"error": {"code": "SUGGESTION_CLOSED", "message": "선택지가 이미 확정되었습니다."}}
```

#### 기존 선택지와 중복: `409 Conflict`

```json
{"error": {"code": "DUPLICATE_OPTION", "message": "이미 등록된 선택지입니다."}}
```

### 선택지 제안 권한 포기

`POST /api/decisions/{id}/suggestion/skip`

제안 권한만 포기하고 투표 자격은 유지한다.

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `status` | string | O | 확정 후 VOTING |
| `options` | object[] | O | 선택지 목록 |
| `options[].id` | integer | O | 선택지 ID |
| `options[].text` | string | O | 선택지 내용 |

#### 기존 선택지로 투표 시작: `200 OK`

```json
{
  "status": "VOTING",
  "options": [{"id": 1, "text": "전시 관람"}, {"id": 2, "text": "영화 보기"}]
}
```

권한 및 종료 관련 오류는 [추가 선택지 제안](#추가-선택지-제안)과 동일하다.

## 투표

### 투표 제출 및 추천 이유 등록

`POST /api/decisions/{id}/votes`

배정된 고민에 한 번만 투표할 수 있다. 종료 전까지 타인의 선택과 이유를 공개하지 않는다.

**요청 본문**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `optionId` | integer | O | 확정된 선택지 ID |
| `reason` | string | X | 추천 이유 |

```json
{"optionId": 3, "reason": "조용히 책을 읽기 좋아요."}
```

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `myOptionId` | integer | O | 제출한 선택지 ID |
| `status` | string | O | VOTING 또는 CLOSED |
| `voteCount` | integer | O | 제출된 투표 수 |

#### 투표 완료: `201 Created`

```json
{"myOptionId": 3, "status": "VOTING", "voteCount": 2}
```

#### 마지막 표로 정원을 채운 경우: `201 Created`

```json
{"myOptionId": 3, "status": "CLOSED", "voteCount": 3}
```

#### 선택지 확정 전: `409 Conflict`

```json
{"error": {"code": "SUGGESTION_PENDING", "message": "선택지가 아직 확정되지 않았습니다."}}
```

#### 이미 투표한 경우: `409 Conflict`

```json
{"error": {"code": "ALREADY_VOTED", "message": "이미 투표한 고민입니다."}}
```

### 참여 인원 및 투표 진행 상태 조회

`GET /api/decisions/{id}/status`

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `status` | string | O | WAITING, VOTING, CLOSED |
| `voteCount` | integer | O | 투표 참여 인원 |
| `jurySize` | integer | O | 정원 |
| `closesAt` | string | O | 마감 시각 |
| `hasVoted` | boolean | O | 본인의 투표 여부 |

#### 진행 상태 조회 성공: `200 OK`

```json
{
  "status": "VOTING",
  "voteCount": 2,
  "jurySize": 3,
  "closesAt": "2027-02-01T12:00:00Z",
  "hasVoted": true
}
```

## 결과

### 최종 투표 결과 및 참여 성과 조회

`GET /api/decisions/{id}/result`

정원이 차거나 마감 시각이 되면 자동 판정한다. 작성자, 제안자, 투표자만 결과를 조회할 수 있다.

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `verdict` | string | O | 판정 유형 |
| `winnerOptionIds` | integer[] | O | 최다 득표 선택지 ID 목록 |
| `voteCount` | integer | O | 총 투표 수 |
| `jurySize` | integer | O | 정원 |
| `tally` | object[] | O | 선택지별 결과 |
| `tally[].optionId` | integer | O | 선택지 ID |
| `tally[].votes` | integer | O | 득표 수 |
| `tally[].reasons` | string[] | O | 익명 추천 이유 |
| `myOptionId` | integer/null | O | 본인이 투표한 선택지 ID |
| `badges` | string[] | O | 본인의 참여 성과 |

#### 단독 1위: `200 OK`

```json
{
  "verdict": "WINNER",
  "winnerOptionIds": [3],
  "voteCount": 3,
  "jurySize": 3,
  "tally": [
    {"optionId": 1, "votes": 1, "reasons": []},
    {"optionId": 2, "votes": 0, "reasons": []},
    {"optionId": 3, "votes": 2, "reasons": ["조용히 책을 읽기 좋아요."]}
  ],
  "myOptionId": 3,
  "badges": ["WILDCARD_WIN"]
}
```

#### 동점으로 공동 추천: `200 OK`

```json
{
  "verdict": "JOINT",
  "winnerOptionIds": [1, 2, 3],
  "voteCount": 3,
  "jurySize": 3,
  "tally": [
    {"optionId": 1, "votes": 1, "reasons": []},
    {"optionId": 2, "votes": 1, "reasons": []},
    {"optionId": 3, "votes": 1, "reasons": ["조용히 책을 읽기 좋아요."]}
  ],
  "myOptionId": 3,
  "badges": []
}
```

#### 판정 전: `409 Conflict`

```json
{"error": {"code": "RESULT_PENDING", "message": "종료 후 결과를 확인해 주세요."}}
```

**정원 미달 시 판정안**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `verdict` | string | O | 무투표 NO_VOTES, 1표 SINGLE, 2표 이상 단독 1위 CONSENSUS, 동률 JOINT |
| `winnerOptionIds` | integer[] | O | 무투표 시 빈 배열 |

### 참여 성과

- `CASTING_VOTE` — 마지막 표로 동점을 깨고 단독 1위 확정
- `WILDCARD_WIN` — 직접 제안한 선택지가 단독 1위
- `MINORITY` — 내 선택이 추천 목록에서 제외
- `UNANIMOUS` — 정원 전원이 같은 선택지에 투표

## 활동

### 내가 등록한 고민 조회

`GET /api/users/me/decisions`

로그인한 사용자가 작성한 고민만 반환한다.

**쿼리**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `cursor` | string | X | 이전 응답의 nextCursor. 첫 조회는 생략 |
| `limit` | integer | X | 1~100개, 기본 20개 |
| `status` | string | X | WAITING, VOTING, CLOSED 중 하나 |

**items 항목**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `status` | string | O | WAITING 제안 대기, VOTING 투표 중, CLOSED 종료 |
| `voteCount` | integer | O | 제출된 투표 수 |
| `jurySize` | integer | O | 배심원 정원 |
| `closesAt` | string | O | 마감 시각 |

#### 내 고민 조회 성공: `200 OK`

```json
{
  "items": [
    {
      "id": 1,
      "title": "비 오는 주말에 뭘 할까요?",
      "status": "VOTING",
      "voteCount": 1,
      "jurySize": 3,
      "closesAt": "2027-02-01T12:00:00Z"
    }
  ],
  "nextCursor": null
}
```

### 내가 참여한 투표 기록 조회

`GET /api/users/me/votes`

**쿼리**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `status` | string | X | `WAITING`, `VOTING`, `CLOSED` 상태 필터 |
| `cursor` | string | X | 이전 응답의 `nextCursor`. 첫 조회 시 생략 |
| `limit` | integer | X | 요청할 기록 수, 기본 20개, 최대 100개 |

**items 항목**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `decisionId` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `status` | string | O | VOTING 또는 CLOSED |
| `optionId` | integer | O | 투표한 선택지 ID |
| `suggestedOptionId` | integer/null | O | 내가 제안한 선택지 ID, 미제안 시 null |
| `votedAt` | string | O | 투표 시각 |
| `verdict` | string/null | O | 진행 중 null |
| `badges` | string[] | O | 내 참여 성과, 진행 중 빈 배열 |

#### 참여 기록 조회 성공: `200 OK`

```json
{
  "items": [
    {
      "decisionId": 1,
      "title": "비 오는 주말에 뭘 할까요?",
      "status": "CLOSED",
      "optionId": 3,
      "suggestedOptionId": 3,
      "votedAt": "2027-02-01T11:03:00Z",
      "verdict": "WINNER",
      "badges": ["WILDCARD_WIN"]
    }
  ],
  "nextCursor": null
}
```

#### 참여한 투표 없음: `200 OK`

```json
{"items": [], "nextCursor": null}
```

## 알림

로그인한 사용자는 본인 알림만 조회하고 읽음 처리할 수 있다. 알림을 누르면 해당 알림을 읽음 처리하고 `GET /api/decisions/{decisionId}/result`로 결과를 조회한다.

### 알림 목록 조회

`GET /api/notifications`

**쿼리**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `cursor` | string | X | 이전 응답의 nextCursor. 첫 조회 시 생략 |
| `limit` | integer | X | 요청할 알림 수, 기본 20개 |

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `items` | object[] | O | 최신순 알림 목록. 각 항목은 [알림 데이터](#알림-데이터) 형식 |
| `nextCursor` | string/null | O | 다음 페이지 커서. 마지막이면 null |

#### 알림이 있는 경우: `200 OK`

```json
{
  "items": [
    {
      "notificationId": 12,
      "type": "vote:completed",
      "decisionId": 1,
      "title": "비 오는 주말에 뭘 할까요?",
      "message": "참여한 고민의 판정이 완료되었습니다.",
      "createdAt": "2027-02-01T11:05:00Z",
      "readAt": null
    }
  ],
  "nextCursor": null
}
```

#### 알림이 없는 경우: `200 OK`

```json
{"items": [], "nextCursor": null}
```

### 읽지 않은 알림 개수 조회

`GET /api/notifications/unread-count`

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `unreadCount` | integer | O | readAt이 null인 본인 알림 수 |

#### 조회 성공: `200 OK`

```json
{"unreadCount": 2}
```

### 알림 읽음 처리

`PATCH /api/notifications/{id}/read`

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 경로에 넣을 notificationId |

#### 읽음 처리 완료 또는 이미 읽은 경우: `204 No Content`

최초 읽은 시각을 유지한다.

#### 알림이 없거나 다른 사용자의 알림인 경우: `404 Not Found`

```json
{"error": {"code": "NOTIFICATION_NOT_FOUND", "message": "알림을 찾을 수 없습니다."}}
```

### 전체 알림 읽음 처리

`PATCH /api/notifications/read-all`

요청 처리 시점까지 저장된 본인의 미확인 알림만 읽음 처리한다.

#### 처리 완료 또는 읽지 않은 알림이 없는 경우: `204 No Content`

## 실시간 알림

WebSocket 연결 경로는 `/api/socket`이다. 브라우저는 `new WebSocket('wss://호스트/api/socket')`으로 연결한다. 서버는 연결 시 서비스 인증 쿠키를 검증하고 로그인한 사용자의 연결에만 이벤트를 보낸다.

### 판정 이벤트

| 이벤트 | 수신자 | 전송 조건 |
|---|---|---|
| `decision:completed` | 고민 작성자 | 등록한 고민의 판정 완료 |
| `vote:completed` | 투표한 배심원 | 참여한 고민의 판정 완료 |
| `suggestion:won` | 선택지 제안자 | 제안한 선택지가 단독 1위로 채택 |

투표와 제안 채택 조건을 모두 충족하면 별도 알림 두 건을 받는다. 투표 진행 중에는 이벤트를 보내지 않는다.

### 알림 데이터

REST 목록의 각 항목과 WebSocket 이벤트는 같은 JSON 형식을 사용한다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `notificationId` | integer | O | 알림 ID |
| `type` | string | O | 판정 이벤트 이름 |
| `decisionId` | integer | O | 결과를 조회할 고민 ID |
| `title` | string | O | 고민 제목 |
| `message` | string | O | 사용자에게 표시할 알림 문구 |
| `createdAt` | string | O | 알림 생성 시각 |
| `readAt` | string/null | O | 최초로 읽은 시각. 미확인 시 null |

#### 배심원이 받는 이벤트: `vote:completed`

```json
{
  "notificationId": 12,
  "type": "vote:completed",
  "decisionId": 1,
  "title": "비 오는 주말에 뭘 할까요?",
  "message": "참여한 고민의 판정이 완료되었습니다.",
  "createdAt": "2027-02-01T11:05:00Z",
  "readAt": null
}
```

### 저장 및 재접속

- 서버는 최종 판정과 알림을 같은 트랜잭션에 저장하고 커밋 후 이벤트를 전송한다. 수신자·고민·이벤트 조합당 한 건만 저장한다.
- 첫 연결과 재접속 시 알림 목록과 읽지 않은 개수를 다시 조회한다. 동일한 `notificationId`는 한 번만 표시한다.
