# API 명세서

요청 경로는 프론트엔드 기준 상대 경로다.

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
| 성향 | GET | `/api/users/me/personality/status` | [분석 가능 여부](#배심원-성향-분석) | O |
| 성향 | POST | `/api/users/me/personality` | [성향 분석](#배심원-성향-분석) | O |
| 성향 | GET | `/api/users/me/personality` | [최근 결과](#배심원-성향-분석) | O |
| 성향 | GET | `/api/users/me/personality/history` | [분석 기록](#배심원-성향-분석) | O |
| 성향 | GET | `/api/users/me/personality/profile` | [대표 결과 조회](#배심원-성향-분석) | O |
| 성향 | PUT | `/api/users/me/personality/profile` | [대표 결과 설정](#배심원-성향-분석) | O |
| 성향 | DELETE | `/api/users/me/personality/profile` | [대표 결과 해제](#배심원-성향-분석) | O |
| 고민 | POST | `/api/decisions` | [고민 등록](#고민-등록) | O |
| 고민 | GET | `/api/decisions` | [고민 목록 조회](#고민-목록-조회) | O |
| 고민 | GET | `/api/decisions/{id}` | [고민 상세 조회](#고민-상세-조회) | O |
| 이미지 | POST | `/api/images` | [이미지 업로드](#이미지-업로드) | O |
| 이미지 | GET | `/api/images/{id}` | [이미지 조회](#이미지-조회) | O |
| 이미지 | DELETE | `/api/images/{id}` | [미첨부 이미지 삭제](#미첨부-이미지-삭제) | O |
| 공감 | PUT | `/api/decisions/{id}/like` | [종료 고민 공감](#종료-고민-공감) | O |
| 공감 | DELETE | `/api/decisions/{id}/like` | [공감 취소](#공감-취소) | O |
| 신고 | POST | `/api/decisions/{id}/reports` | [고민 신고](#고민-신고) | O |
| 차단 | PUT | `/api/decisions/{id}/block` | [작성자 차단](#작성자-차단) | O |
| 차단 | GET | `/api/users/me/blocks` | [내 차단 목록](#내-차단-목록) | O |
| 차단 | DELETE | `/api/users/me/blocks/{id}` | [차단 해제](#차단-해제) | O |
| 매칭 | POST | `/api/matching` | [참여 가능한 고민 배정](#참여-가능한-고민-배정) | O |
| 매칭 | POST | `/api/matching/{id}/skip` | [배정된 고민 건너뛰기](#배정된-고민-건너뛰기) | O |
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
- 로그인과 콜백은 브라우저 이동으로 처리한다. 종료된 고민의 목록·상세·결과·이미지는 로그인 없이 조회할 수 있다. 인증이 필요한 요청은 서비스 인증 쿠키를 사용한다. 갱신은 갱신 쿠키를 사용한다.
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

갱신 쿠키를 확인하고 인증·갱신 쿠키를 모두 교체한다. 이전 토큰은 즉시 만료된다. 서버는 로그아웃한 세션과 인증·갱신 기간이 모두 끝난 세션을 주기적으로 삭제한다.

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

등록 후 서버가 카테고리와 선택지 텍스트를 Gemini에 보내 선택지별 성향 가중치를 계산한다. 처리 중에도 투표할 수 있다.

`POST /api/decisions`

이미지가 있으면 먼저 업로드하고 반환된 ID를 전달한다.

**요청 본문**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `title` | string | O | 앞뒤 공백 제거 후 1~100자 |
| `category` | string | X | FOOD, FASHION, LEISURE, SHOPPING, CAREER, RELATIONSHIP, ETC · 기본 ETC |
| `description` | string | O | 빈 문자열 불가, UTF-8 최대 65,535바이트 |
| `options` | string[] | O | 서로 다른 선택지 2개 이상, 각 1~255자 |
| `jurySize` | integer | X | 배심원 정원 1~65,535명, 기본 3명 |
| `closesAt` | string | O | 현재보다 미래인 마감 시각 |
| `imageIds` | integer[] | X | 본인이 업로드한 이미지 ID 목록 |

```json
{
  "title": "비 오는 주말에 뭘 할까요?",
  "category": "LEISURE",
  "description": "실내에서 두 시간 정도 보내고 싶어요.",
  "options": ["전시 관람", "영화 보기", "북카페 가기"],
  "jurySize": 3,
  "closesAt": "2027-02-01T12:00:00Z",
  "imageIds": [1]
}
```

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 생성한 고민 ID |
| `status` | string | O | 등록 즉시 VOTING |
| `category` | string | O | 카테고리 |
| `createdAt` | string | O | 등록 시각 |

#### 고민 등록 성공: `201 Created`

```json
{"id": 1, "status": "VOTING", "category": "LEISURE", "createdAt": "2027-02-01T10:00:00Z"}
```

#### 선택지가 부족하거나 중복된 경우: `400 Bad Request`

```json
{"error": {"code": "INVALID_OPTIONS", "message": "서로 다른 선택지를 2개 이상 입력해 주세요."}}
```

#### 본인 소유의 미사용 이미지가 아닌 경우: `400 Bad Request`

```json
{"error": {"code": "INVALID_IMAGE", "message": "첨부할 수 없는 이미지입니다."}}
```

고민과 선택지 저장, 이미지 연결은 한 트랜잭션으로 처리한다. 등록 후 선택지는 변경할 수 없다.

### 고민 목록 조회

`GET /api/decisions`

`GET /api/decisions?status=CLOSED&category=FOOD`로 종료된 음식 고민만 조회할 수 있다. 등록되지 않은 카테고리는 `400 Bad Request`를 반환한다.

최신 ID부터 조회한다. 마지막 페이지의 `nextCursor`는 null이다. 목록 조회로 배심원이 배정되지는 않는다. 비로그인 시 종료된 고민만 반환하며 `status=VOTING` 요청은 `401 Unauthorized`로 처리한다. 작성자와 후보별 득표 수는 공개하지 않는다.

목록·상세·진행 상태 조회에서 마감 시각이 지난 고민은 `CLOSED`로 표시한다. 조회 요청은 판정을 저장하지 않는다.

**쿼리**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `cursor` | string | X | 이전 응답의 nextCursor. 첫 조회는 생략 |
| `limit` | integer | X | 1~100개, 기본 20개 |
| `status` | string | X | VOTING, CLOSED 중 하나. 생략하면 열람 가능한 전체 조회 |
| `category` | string | X | FOOD, FASHION, LEISURE, SHOPPING, CAREER, RELATIONSHIP, ETC 중 하나 |

**items 항목**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `category` | string | O | FOOD, FASHION, LEISURE, SHOPPING, CAREER, RELATIONSHIP, ETC |
| `createdAt` | string | O | 등록 시각 |
| `status` | string | O | VOTING 투표 중, CLOSED 종료 |
| `likeCount` | integer | O | 공감 수 |
| `isLiked` | boolean | O | 내 공감 여부 |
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
      "category": "LEISURE",
      "createdAt": "2027-02-01T10:00:00Z",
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

종료된 안건은 누구나 조회할 수 있다. 진행 중 안건은 작성자, 유효한 배정을 가진 배심원, 투표자만 조회할 수 있다. 비로그인은 `401 UNAUTHENTICATED`, 권한이 없는 로그인 사용자는 `403 FORBIDDEN`, 존재하지 않는 고민은 `404 NOT_FOUND`를 반환한다.

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `category` | string | O | FOOD, FASHION, LEISURE, SHOPPING, CAREER, RELATIONSHIP, ETC |
| `createdAt` | string | O | 등록 시각 |
| `status` | string | O | VOTING 투표 중, CLOSED 종료 |
| `likeCount` | integer | O | 공감 수 |
| `isLiked` | boolean | O | 내 공감 여부 |
| `voteCount` | integer | O | 제출된 투표 수 |
| `jurySize` | integer | O | 배심원 정원 |
| `closesAt` | string | O | 마감 시각 |
| `description` | string | O | 상황 설명 |
| `imageUrls` | string[] | O | 첨부 이미지 경로 |
| `options` | object[] | O | 선택지 목록 |
| `options[].id` | integer | O | 선택지 ID |
| `options[].text` | string | O | 선택지 내용 |
| `myOptionId` | integer/null | O | 나의 선택지 ID, 미투표 시 null |

#### 상세 조회 성공: `200 OK`

```json
{
  "id": 1,
  "title": "비 오는 주말에 뭘 할까요?",
  "category": "LEISURE",
  "createdAt": "2027-02-01T10:00:00Z",
  "status": "VOTING",
  "voteCount": 1,
  "jurySize": 3,
  "closesAt": "2027-02-01T12:00:00Z",
  "description": "실내에서 두 시간 정도 보내고 싶어요.",
  "imageUrls": ["/api/images/1"],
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

업로드 후 24시간 이상 고민에 첨부되지 않은 이미지는 자동 삭제 대상이다. 삭제된 ID로 고민을 등록하면 `400 INVALID_IMAGE`가 반환되므로 다시 업로드한다.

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

종료된 고민의 첨부 이미지는 누구나 볼 수 있으며 브라우저에서 24시간 캐시한다. 미첨부 이미지와 진행 중인 고민 이미지는 캐시하지 않는다. 첨부 전에는 업로더만, 첨부 후에는 고민 상세 조회 권한이 있는 사용자만 열 수 있다.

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

## 공감

고민 목록·상세·결과와 내 고민 목록에서 아래 두 필드를 반환한다. `status`가 `CLOSED`이거나 결과 조회가 성공한 경우에만 공감 버튼을 표시한다. 비로그인 사용자는 공감 수를 볼 수 있고 버튼을 누르면 로그인을 안내한다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `likeCount` | integer | O | 전체 공감 수 |
| `isLiked` | boolean | O | 내가 공감했으면 true, 비로그인은 false |

두 요청 모두 경로의 `id`는 고민 ID이며 요청 본문은 없다. 같은 요청을 반복해도 한 번만 반영된다. 성공 응답으로 버튼 상태와 공감 수를 갱신한다.

### 종료 고민 공감

`PUT /api/decisions/{id}/like`

#### 공감 성공: `200 OK`

```json
{"likeCount": 8, "isLiked": true}
```

### 공감 취소

`DELETE /api/decisions/{id}/like`

#### 취소 성공: `200 OK`

```json
{"likeCount": 7, "isLiked": false}
```

### 공감 공통 오류

#### 진행 중인 고민: `409 Conflict`

```json
{"error":{"code":"RESULT_PENDING","message":"종료된 고민에만 공감할 수 있습니다."}}
```

미로그인 시 `401 Unauthorized`, 잘못된 ID는 `400 Bad Request`, 존재하지 않는 고민은 `404 Not Found`를 반환한다.

## 신고와 차단

모두 로그인이 필요하다. 상세 조회가 가능한 다른 사람의 고민에만 신고·차단할 수 있다. 작성자 ID는 노출하지 않는다.

### 고민 신고

`POST /api/decisions/{id}/reports`

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 경로의 고민 ID |
| `reason` | string | O | SPAM 광고·도배, ABUSE 욕설·괴롭힘, SEXUAL 음란물, VIOLENCE 폭력, PRIVACY 개인정보, OTHER 기타 |
| `detail` | string | X | 500자 이내. OTHER는 공백을 제외한 내용 필수 |

```json
{"reason":"SPAM","detail":"같은 광고가 반복됩니다."}
```

#### 신고 접수 성공: `201 Created`

신고 ID를 반환한다. 신고만으로 게시물이 숨겨지거나 작성자가 차단되지는 않는다.

```json
{"id":12}
```

#### 이미 신고한 고민: `409 Conflict`

```json
{"error":{"code":"ALREADY_REPORTED","message":"이미 신고한 고민입니다."}}
```

#### 잘못된 사유 또는 내용: `400 Bad Request`

```json
{"error":{"code":"INVALID_REQUEST","message":"신고 사유와 내용을 확인해 주세요."}}
```

### 작성자 차단

`PUT /api/decisions/{id}/block`

경로에 고민 ID를 넣는다. 요청 본문은 없다. 신고와 차단을 함께 할 때는 신고 성공 또는 `ALREADY_REPORTED` 확인 후 차단한다.

#### 차단 성공 또는 같은 고민에서 재요청: `200 OK`

```json
{"id":7}
```

반환값은 차단 ID다. 차단한 사람의 로그인 화면에서 해당 작성자의 모든 고민을 목록과 무작위 배정에서 제외한다. 진행 중인 해당 작성자의 배정은 자동으로 건너뛴다. 별도 skip 요청 없이 다시 매칭하고 목록을 새로 조회한다. 기존 투표와 활동 기록은 유지되며 공개된 종료 고민은 직접 링크로 열 수 있다.

#### 본인의 고민 신고 또는 차단: `403 Forbidden`

```json
{"error":{"code":"SELF_TARGET","message":"본인의 고민에는 사용할 수 없습니다."}}
```

### 내 차단 목록

`GET /api/users/me/blocks`

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `items[].id` | integer | O | 해제에 사용할 차단 ID |
| `items[].decisionId` | integer | O | 처음 차단한 고민 ID |
| `items[].createdAt` | string | O | 차단 시각 |

#### 최신순 조회 성공: `200 OK`

```json
{"items":[{"id":7,"decisionId":42,"createdAt":"2027-01-02T07:00:00Z"}]}
```

### 차단 해제

`DELETE /api/users/me/blocks/{id}`

경로에 차단 ID를 넣는다. 차단 해제 후 이미 건너뛴 고민은 다시 배정되지 않는다.

#### 해제 성공: `204 No Content`

#### 본인의 차단 기록이 없는 경우: `404 Not Found`

```json
{"error":{"code":"NOT_FOUND","message":"차단 기록을 찾을 수 없습니다."}}
```

## 매칭

### 참여 가능한 고민 배정

`POST /api/matching`

배정 즉시 투표할 수 있다. 자격이 있는 고민 중 무작위로 배정한다. 본인 작성·투표·건너뛰기 항목은 제외한다.

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 매칭 ID |
| `decisionId` | integer | O | 배정된 고민 ID |
| `expiresAt` | string | O | 배정 만료 시각 |
| `canVote` | boolean | O | 투표 가능 여부 |

#### 신규 배정: `201 Created`

```json
{
  "id": 1,
  "decisionId": 1,
  "expiresAt": "2027-02-01T11:05:00Z",
  "canVote": true
}
```

#### 기존 배정으로 복귀: `200 OK`

```json
{
  "id": 1,
  "decisionId": 1,
  "expiresAt": "2027-02-01T11:05:00Z",
  "canVote": true
}
```

#### 배정 가능한 고민 없음: `204 No Content`

### 배정된 고민 건너뛰기

`POST /api/matching/{id}/skip`

건너뛰면 해당 배정의 투표 자격을 잃는다.

#### 건너뛰기 성공: `204 No Content`

### 매칭·투표 공통 오류

#### 건너뛰기 또는 투표 요청 시 배정이 만료된 경우: `410 Gone`

```json
{"error": {"code": "MATCHING_EXPIRED", "message": "배정이 만료되었습니다."}}
```

#### 고민이 이미 종료된 경우: `410 Gone`

```json
{"error": {"code": "DECISION_CLOSED", "message": "이미 종료된 고민입니다."}}
```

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

#### 이미 투표한 경우: `409 Conflict`

```json
{"error": {"code": "ALREADY_VOTED", "message": "이미 투표한 고민입니다."}}
```

### 참여 인원 및 투표 진행 상태 조회

`GET /api/decisions/{id}/status`

**응답 필드**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `status` | string | O | VOTING, CLOSED |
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

정원이 차거나 마감 시각이 되면 자동 판정한다. 종료 후 누구나 결과를 조회할 수 있다. 비로그인 시 `myOptionId`는 null, `badges`는 빈 배열이다.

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
  "badges": ["CASTING_VOTE"]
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
| `status` | string | X | VOTING, CLOSED 중 하나 |
| `category` | string | X | FOOD, FASHION, LEISURE, SHOPPING, CAREER, RELATIONSHIP, ETC 중 하나 |

**items 항목**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `id` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `category` | string | O | FOOD, FASHION, LEISURE, SHOPPING, CAREER, RELATIONSHIP, ETC |
| `createdAt` | string | O | 등록 시각 |
| `status` | string | O | VOTING 투표 중, CLOSED 종료 |
| `likeCount` | integer | O | 공감 수 |
| `isLiked` | boolean | O | 내 공감 여부 |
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
      "category": "LEISURE",
      "createdAt": "2027-02-01T10:00:00Z",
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
| `status` | string | X | `VOTING`, `CLOSED` 상태 필터 |
| `cursor` | string | X | 이전 응답의 `nextCursor`. 첫 조회 시 생략 |
| `limit` | integer | X | 요청할 기록 수, 기본 20개, 최대 100개 |

**items 항목**

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `decisionId` | integer | O | 고민 ID |
| `title` | string | O | 고민 제목 |
| `status` | string | O | VOTING 또는 CLOSED |
| `optionId` | integer | O | 투표한 선택지 ID |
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
      "votedAt": "2027-02-01T11:03:00Z",
      "verdict": "WINNER",
      "badges": ["CASTING_VOTE"]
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

브라우저는 로그인 후 같은 호스트의 `/api/socket`에 연결한다. 서버는 연결 시 인증 쿠키를 검증한다. 여러 사용자와 동일 계정의 여러 탭이 동시에 연결할 수 있다. 각 탭은 해당 계정의 알림만 받는다.

```js
const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
const socket = new WebSocket(`${protocol}//${location.host}/api/socket`)
```

개발 서버는 `APP_ORIGIN`과 `http://localhost:3000`을 허용한다. 외부 PC에서는 Vite의 `/api/` 프록시에 `ws: true`를 설정하고 로그인과 소켓에 같은 프록시를 사용한다. 허용되지 않은 Origin은 `403`, 인증 쿠키가 없거나 만료되면 `401`로 연결을 거부한다.

### 판정 이벤트

| 이벤트 | 수신자 | 전송 조건 |
|---|---|---|
| `decision:completed` | 고민 작성자 | 등록한 고민의 판정 완료 |
| `vote:completed` | 투표한 배심원 | 참여한 고민의 판정 완료 |

투표 진행 중에는 이벤트를 보내지 않는다.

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

## 배심원 성향 분석

기본 경로는 `/api/users/me/personality`이며 로그인한 본인만 이용한다. 최초 15표부터, 이후 직전 분석보다 5표 이상 늘면 다시 요청할 수 있다. 매번 요청 시점까지의 전체 투표를 집계한다.

### GET /status

14표를 투표한 경우: `200 OK`

```json
{"voteCount":14,"requiredVoteCount":15,"remainingVoteCount":1,"analyzing":false,"canAnalyze":false,"lastAnalyzedAt":null}
```

### POST /api/users/me/personality

| Body | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| consent | boolean | O | Gemini에 집계 수치 전송 동의. true만 허용 |

선택지마다 E/I, S/N, T/F, J/P 가중치를 각각 **−10~+10 정수**로 저장한다. 양수는 앞 글자, 음수는 뒤 글자, 0은 중립이다. 같은 선택지는 모든 배심원에게 같은 점수를 준다.

축별 점수는 50에 평균 가중치의 5배를 더한 값이다. 50에서 떨어진 거리를 반올림한다. 예를 들어 15표의 E 합계가 −60이면 E 점수는 30이다. 결과 설명을 만들 때는 Gemini에 투표 수와 네 점수만 전송한다.

기존 고민의 가중치가 없으면 첫 분석 요청에서 계산을 예약한다. 준비가 끝난 뒤 같은 요청을 다시 보낸다. 추가 투표는 필요 없다.

가중치를 준비 중인 경우: `409 Conflict`

```json
{"error":{"code":"WEIGHTS_PENDING","message":"선택지 가중치를 준비 중입니다. 잠시 후 다시 시도해 주세요."}}
```

분석에 성공한 경우: `201 Created`

```json
{
  "id": 3, "voteCount": 15, "createdAt": "2027-01-02T10:00:00.000Z",
  "mbti": "INTJ", "title": "냉철한 전략 판사",
  "scores": {"E":25,"S":30,"T":70,"J":60},
  "description": "효율을 중시하는 편이에요. 미리 계획하는 선택을 자주 했어요.",
  "traits": ["효율 중시","계획적","독립적"]
}
```

각 점수가 50 초과면 E·S·T·J, 미만이면 I·N·F·P, 50이면 X로 표시한다. 재미로 보는 투표 성향이다.

동의하지 않은 경우: `400 Bad Request`

```json
{"error":{"code":"CONSENT_REQUIRED","message":"분석에 동의해 주세요."}}
```

투표가 부족한 경우: `409 Conflict`

```json
{"error":{"code":"MORE_VOTES_REQUIRED","message":"투표가 더 필요합니다."}}
```

이미 분석 중인 경우: `409 Conflict`

```json
{"error":{"code":"ANALYSIS_BUSY","message":"이미 분석 중입니다."}}
```

집계 중 내역이 변경되면 `409 VOTES_CHANGED`, 요청 한도 초과 시 `429 AI_RATE_LIMIT`, 응답 오류 시 `502 AI_INVALID_RESPONSE`, 연결 실패나 키 미설정 시 `503 AI_UNAVAILABLE`을 반환한다. 실패한 분석은 저장되지 않는다.

### GET /api/users/me/personality · GET /profile

각각 최신 결과와 직접 선택한 대표 결과를 반환한다. 재분석해도 대표 결과는 유지된다.

조회한 경우: `200 OK` (분석 결과와 동일한 JSON, 없으면 `null`)

### GET /history

| Query | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| cursor | string | X | 직전 응답의 nextCursor |
| limit | number | X | 1~100, 기본 20 |

최신순으로 분석 결과를 반환한다. 기록이 없는 경우: `200 OK`

```json
{"items":[],"nextCursor":null}
```

### PUT /profile · DELETE /profile

| PUT Body | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| analysisId | number | O | 본인의 분석 결과 ID |

설정한 경우: `200 OK` (선택한 분석 결과 JSON)

본인 기록에 없는 경우: `404 Not Found`

```json
{"error":{"code":"NOT_FOUND","message":"분석 기록을 찾을 수 없습니다."}}
```

DELETE로 대표 지정을 해제한 경우: `204 No Content` (기록 유지)
