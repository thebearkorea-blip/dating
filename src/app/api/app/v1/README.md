# 앱용 REST API `/api/app/v1`

네이티브 앱(Expo)이 부르는 JSON API. 웹 server action과 같은 공유 함수(`src/engine/app-core.ts` 및 엔진)를 쓰므로 한도·안전·소유권 검사는 웹과 같다.

## 공통

- 인증: `Authorization: Bearer <Clerk 세션 토큰>` (Clerk Expo `getToken()`). 개발 환경(NODE_ENV != production)은 웹과 같이 `dev_session` 쿠키도 된다.
- 모든 응답은 JSON, `cache-control: no-store`. 오류는 `{"error": "<코드>"}`.
- 공통 오류 (모든 경로, 이 순서로 판정)
  - `401 {"error":"unauthorized"}` 인증 없음
  - `403 {"error":"underage"}` 가입된 사용자의 연령대가 18+가 아님(14~17 웹 팬 모드/준비 중 계정, 생년 18 미만). 로그인 직후 `GET me`에서 이것이 오면 앱은 차단 화면을 보인다.
  - `409 {"error":"onboarding_required"}` 관계가 아직 없음(온보딩 전). `onboarding`·`me`·`messages/[id]/reaction|report`·`memories/[id]`·`conversations`·`account`는 이 오류 없이 동작한다. 나머지 `messages`·`apology`·`him`·`memories`·`settings`는 409가 가능하다.
- 잘못된 본문/필드: `400 {"error":"invalid"}`. 남의 자원·없는 자원: `404 {"error":"not_found"}`.
- 날짜는 ISO 8601 문자열(UTC). 사진은 `/api/media/<mediaId>`(같은 Bearer 인증, 이미지로 302 또는 응답).

## GET /me

```json
{
  "onboarded": true,
  "displayName": "ゆき",
  "plan": "free",
  "quota": { "limit": 5, "left": 3 },
  "product": "jp",
  "minAppVersion": "1.0.0",
  "character": { "name": "ヨヌ", "initial": "ヨ", "avatarUrl": null, "activity": "練習中" }
}
```

- `plan`: `"free"` | `"paid"`. `quota`: 오늘 한도와 남은 횟수(KST 자정 리셋). `product`: `"jp"` | `"us"`.
- `minAppVersion`: 앱 버전이 이보다 낮으면 강제 업데이트 화면. `onboarded:false`면 온보딩 화면으로.
- `character.avatarUrl`: 없으면 `null`(이니셜 원 표시). `activity`: 활동 문구(온보딩 전은 `""`).

## POST /onboarding

앱은 18세 이상 전용.

```json
// 요청
{ "displayName": "ゆき", "city": "tokyo", "timezone": "Asia/Tokyo", "birthYear": 1995, "aiNotice": true, "terms": true, "aiTransferConsent": true }
// 200
{ "ok": true }
```

- `city`: `seoul | tokyo | london | new_york | los_angeles | sydney | other`. `timezone`: IANA(없거나 잘못되면 도시 기본값).
- `aiNotice`·`terms`·`aiTransferConsent`가 모두 `true`가 아니거나 필드 누락·`displayName` 빈 값이면 `400 invalid`.
- 13세 미만과 14~17세는 모두 `403 {"error":"underage"}`, 관계를 만들지 않는다(생년은 저장되어 이후 모든 경로가 403).
- 이미 온보딩한 성인이 다시 보내면 프로필만 갱신하고 `200`. 콘텐츠 미적재는 `503 {"error":"no_content"}`.
- 온보딩이 끝나면 첫 장면 메시지가 대화에 들어 있다(`GET messages`).

## GET /messages?before=&after=&around=&limit=

쿼리 없음 = 최신. `before=<messageId>&limit=50`(과거 페이지, limit 1~50), `after=<messageId>`(그 이후 새 것), `around=<messageId>`. 웹 `/api/chat/messages`와 같은 응답.

```json
{
  "messages": [
    {
      "id": "uuid",
      "sender": "char",
      "text": "おはよう",
      "mediaId": null,
      "at": "2026-12-01T03:00:00.000Z",
      "replyTo": { "id": "uuid", "sender": "user", "text": "…(200자 절삭)", "mediaId": null },
      "reactions": { "user": "❤️", "char": "😂" },
      "status": "read",
      "readAt": "2026-12-01T03:01:00.000Z"
    }
  ],
  "serverNow": "2026-12-01T03:02:00.000Z",
  "wakeAt": "2026-12-01T03:02:05.000Z",
  "typing": false,
  "hasMoreBefore": true,
  "activity": "練習中",
  "mine": { "id": "uuid", "status": "delivered", "readAt": null },
  "charReactions": [{ "id": "uuid", "emoji": "❤️" }]
}
```

- `sender`: `"user" | "char" | "member"`. `messages`는 오래된 순. `replyTo`는 없으면 `null`. `reactions`는 비어 있을 수 있다(`{}`).
- `status`/`readAt`: 내 마지막 메시지에만(`status: "read" | "delivered"`, `readAt`은 read일 때만).
- `typing`: 그가 입력 중. `wakeAt`: 다음 상태 변화 시각(없으면 `null`) — 그때 다시 조회. `serverNow` 기준으로 시계를 맞춘다.
- `mine`·`charReactions`: `after` 조회에 해당 메시지가 없어도 읽음/반응을 갱신하기 위한 값.
- 없는/남의 메시지 id로 `before|after|around`: `404`.

## POST /messages

```json
// 요청: id는 클라이언트가 만든 uuid(재시도해도 같은 id), replyTo는 선택(같은 대화의 도착한 메시지 id)
{ "id": "6f0c1c9e-…", "text": "おはよう", "replyTo": null }
// 200
{ "ok": true }
// 200 (최근 60초에 10개 이상 보냄 — 글자를 남기고 안내)
{ "ok": false, "limited": true }
```

- 같은 `id` 재전송은 `{ok:true}`(저장·답장 중복 없음).
- 그의 답장은 응답 뒤 비동기로 생긴다. `GET messages?after=<마지막 id>`를 `wakeAt`에 맞춰 폴링한다.
- 하루 한도가 소진돼도 `{ok:true}`이며, 그의 답은 한도 소진 문장으로 대화에 들어온다(웹과 같음). 남은 횟수는 `GET me`의 `quota`.
- 잘못된 id(uuid 아님)·replyTo·본문, 저장 실패는 `400 invalid`(`{"ok":false}` 본문).

## PUT /messages/{id}/reaction

```json
// 요청: 허용 이모지 ❤️ 😂 😮 😢 👍 🥺. null이면 취소
{ "emoji": "❤️" }
// 200
{ "ok": true }
```

내 대화의 도착한 그의 메시지만. 허용 밖 이모지·형식 오류 `400`, 남의 것·없는 것 `404`.

## POST /messages/{id}/report

```json
// 요청: reason = inappropriate | hurtful | out_of_character | other
{ "reason": "hurtful" }
// 200
{ "ok": true }
```

내 대화의 도착한 그의 메시지만. 잘못된 reason `400`, 남의 것·없는 것 `404`. 대화에는 영향이 없다.

## POST /apology

이별 뒤 재시작(사과 입력).

```json
// 요청
{ "text": "ごめんね" }
// 200
{ "result": "accepted" }
```

`result`: `"accepted" | "declined" | "too_early" | "other"`.

## GET /him

```json
{
  "name": "ヨヌ",
  "initial": "ヨ",
  "avatarUrl": null,
  "aiTag": "AIキャラクター",
  "tagline": "…",
  "debutLine": "放送開始まであと3日",
  "activity": "練習中",
  "group": "…",
  "position": "…",
  "age": 24,
  "aboutTitle": "…について",
  "aboutBody": "…",
  "photos": [{ "messageId": "uuid", "mediaId": "uuid", "url": "/api/media/<mediaId>", "at": "2026-12-01T03:00:00.000Z" }]
}
```

`debutLine`·`aboutTitle`·`aboutBody`는 없으면 `null`. `photos`는 최신순(최대 60), 도착한 사진만. 문구는 제품 언어(jp=일본어).

## GET /memories

```json
{ "memories": [{ "id": "uuid", "fact": "お茶が好き", "learnedAt": "2026-12-01T03:00:00.000Z" }] }
```

최신순. 사용자에게 보이는 기억만.

## DELETE /memories/{id}

`200 {"ok":true}`. 남의 것·없는 것·이미 지운 것·uuid 아님은 `404`.

## GET /settings

```json
{
  "displayName": "ゆき",
  "city": "tokyo",
  "timezone": "Asia/Tokyo",
  "cities": [{ "id": "tokyo", "label": "東京" }],
  "pushWindow": { "start": "09:00", "end": "23:00" },
  "pushMax": 2,
  "plan": { "plan": "free", "periodEnd": null, "cancelAtPeriodEnd": false },
  "quota": { "limit": 5, "left": 5 }
}
```

`pushWindow`: 선톡을 받을 시간대(사용자 시간대 기준 "HH:MM"). `pushMax`: 하루 최대 선톡 수(0~4).

## PATCH /settings

모든 필드 선택. 보낸 필드만 바꾸고, 하나라도 잘못되면 `400 invalid`로 아무것도 저장하지 않는다. 응답은 `GET /settings`와 같다.

```json
{
  "displayName": "Yuki",
  "city": "london",
  "timezone": "Europe/London",
  "pushWindow": { "start": "10:00", "end": "22:00" },
  "pushMax": 3
}
```

- `city`를 바꾸면 시간대가 그 도시 값으로 맞춰진다(`other`는 `timezone`(IANA) 사용). `timezone`만 보내면 그 값으로 저장.
- `pushWindow`는 `start != end`, `HH:MM`. `pushMax`는 정수 0~4. `displayName`은 40자까지(초과분 절삭).

## DELETE /conversations

대화·기억을 모두 지우고 관계를 처음 상태로 되돌린다(계정 유지). `200 {"ok":true}`.

## DELETE /account

구독 해지 → 앱 데이터 삭제 → Clerk 계정 삭제. `200 {"ok":true}`. 구독 해지가 실패하면 삭제하지 않고 `502 {"error":"billing"}`. 성공 뒤 앱은 로컬 세션을 지우고 로그인 화면으로 간다.

## POST /push-token · DELETE /push-token

Expo 푸시 토큰 등록/삭제. 온보딩 전에도 된다(409 없음).

```json
// 요청 (둘 다)
{ "token": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]" }
// 200
{ "ok": true }
```

- 토큰 형식(`ExponentPushToken[...]` 또는 `ExpoPushToken[...]`)이 아니거나 누락이면 `400 invalid`.
- POST: 같은 토큰이 다른 계정에 있으면 이 계정으로 옮긴다(기기 한 대의 토큰은 한 계정에만). 같은 토큰 재등록은 중복 없이 200.
- DELETE: 이 계정의 토큰만 지운다. 없어도 200. 앱은 로그아웃 때 부른다.
- 계정 삭제(`DELETE /account`) 때 토큰 행도 함께 지워진다.

### 알림(서버 → 앱)

선톡이 저장되면 서버가 Expo Push API로 보낸다. 계정에 앱 토큰이 있으면 웹 푸시는 보내지 않는다(중복 방지).

- 제목 = 캐릭터 표시 이름, 본문 = 메시지 첫 문장(최대 120자). 지금은 미리보기 숨김 설정이 없다.
- `data`: `{ "url": "/chat", "relId": "<관계 uuid>" }`. 앱은 알림을 누르면 대화방(대화 탭)으로 이동한다.
- Expo가 `DeviceNotRegistered`를 돌려주면 서버가 그 토큰을 지운다. 앱은 실행할 때마다 `POST /push-token`으로 현재 토큰을 다시 등록한다.

## 제외(이 버전에 없음)

Apple 구독 반영 — 이 파일이 갱신된다.
