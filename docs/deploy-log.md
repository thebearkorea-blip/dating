# 운영 배포 로그

한 배포 = 한 줄. 롤백할 때 이 표만 보면 되게 쓴다. STATUS.md에는 배포 이력을 쓰지 않는다. 절차(백업·배포 순서·마이그레이션)는 (프로젝트 배포 문서 경로)에 둔다.

| 날짜 | 커밋 | 백업 | DB 리비전 | 내용 | 프런트 |
|---|---|---|---|---|---|

## 운영 환경 메모 (배포가 아닌 상태)

- (환경변수 추가, 타이머 설치, 정리 후보 등 한 줄씩)

| 2026-11-14 | 77b34c5+cron | — | Neon 0006 + roles.sql | 첫 프리뷰/프로덕션 배포(Hobby, 커스텀 도메인 없음): https://onday-f0divzlj7-easyonechon.vercel.app — Clerk·Neon·AI Gateway(OIDC). 선톡 cron 제외(Hobby) | Next 16 |
| 2026-11-14 | 46c3cd5 | — | 변경 없음 | F4 복구 재배포(build 스크립트·framework nextjs). Deployment Protection 해제. 프로덕션 별칭 https://onday-blush.vercel.app (`/`·`/sign-in` 200) | Next 16 |
| 2026-11-14 | 204945b | — | 변경 없음 | u1: 비로그인 리다이렉트 프로덕션 `/sign-in` 분기 (`/chat` → 307 `/sign-in` 확인) | Next 16 |
| 2026-11-14 | c1fed2e | — | 변경 없음(media 58행 재적재) | 사진 호스팅: Blob 스토어 `onday-photos`(public) + 매니페스트 `public_url` 58장. env 추가: `AI_GATEWAY_API_KEY`(F5), `VAPID_*`, `CRON_SECRET`. 답장 지연 첫 3개 0~2분(u2) | Next 16 |
| 2026-11-14 | e58f0bf | — | 변경 없음 | F6 완화: LLM text 없는 응답 로그 + max_tokens 재시도. 배포본에서 실답장 1건 확인("네, 아까 삼각김밥 하나 먹었어요…") | Next 16 |
| 2026-11-14 | e58f0bf(재배포 2회) | — | 변경 없음 | `CRON_SECRET` 교체(Secret 값은 pull 불가라 로컬 `.data/tmp/cron-secret.txt`에 보관). `/api/cron/proactive` 200 확인. 선톡 1건(사진 ihan-p108 포함)을 11-15 09:30 KST로 수동 틱 생성, `/api/media/ihan-p108` 302→Blob 실화면 확인. 푸시 구독 0(브라우저 알림 허용 대기) | Next 16 |
| 2026-11-14 | df36dd8 | — | 변경 없음 | F6 닫힘: 공급자 순서 anthropic 우선(e0602dd, 효과 없음 확인) + 답장·선톡 maxTokens 1024. 배포본 답장 4건 실측(지연 2분·7분·13분 규칙대로) | Next 16 |
| 2026-11-14 | Q3 persona 커밋 | — | 변경 없음 | persona에 앞으로 24시간 일정 섹션(Q3). GitHub Actions 15분 선톡 틱 가동 | Next 16 |
| 2026-11-15 | 7460ba0 | — | 변경 없음 | u3(즉시 표시·after)·F7(연속 메시지)·대화 중 0~2분·함수 리전 iad1. Vercel CLI 로그아웃 사고(샌드박스가 auth.json 쓰기 거부) → 샌드박스 밖 `vercel login`으로 복구 | Next 16 |
| 2026-11-15 | 2a27c41 + 한국어 고정문장 | — | 변경 없음 | 답장 지연 0(대화 중·첫 3개), persona 현재 시각(Q4), 채팅창 시각·날짜 구분선, 한도·장애 고정 문장 한국어(Q5). 배포본 답장 15~20초 도착 확인 | Next 16 |
| 2026-11-19 | 3955b87 | — (Neon 0006→0009 전 사용자 1·entitlements 1행, down SQL 0007·0008·0009 있음) | Neon 0007·0008·0009 (+roles.sql, 기존 역할 3개 "이미 있음"은 정상) | 제품 완성도 A + B1 Stripe 결제(테스트 모드 코드, 운영 Stripe 키 없음 → 운영 Subscribe는 아직 오류) + 가격 $3·앱 API v1·네이티브 푸시 서버. 배포 https://onday-m6wn7q6fv-easyonechon.vercel.app → 별칭 onday-blush. 확인: /api/health 200 ok, /·/sign-in·/paywall·/support 200, /settings·/chat 비로그인 → /sign-in 리다이렉트, /api/stripe/portal 비로그인 307 /sign-in, 웹훅 서명 없음 400. 로그인 화면 실화면은 로컬(PGlite)에서만 확인 | Next 16 |
| 2026-11-19 | b21c284 (onday-jp) | — | jp Neon 신규 `neon-onday-jp` 0000~0009 + roles.sql + 콘텐츠 적재 | **일본판 첫 배포**(프로젝트 첫 배포가 운영으로 승격됨 — 의도는 미리보기). `https://onday-jp.vercel.app` 랜딩 일본어·月額500円·`/api/health` 200. Stripe 키·`AI_GATEWAY_API_KEY`·`SUPPORT_EMAIL` 없음, Clerk 개발 인스턴스, 【要記入】 남음 — 비공개 운영 | Next 16 |
| 2026-11-20 | 7098150 (onday-jp) | — | 변경 없음 | 캠페인 링크 `/c/<코드>`: 유효 코드 307 → `/sign-up`, 잘못된 코드 404, robots `/c/` 차단 확인. 앱용 API v1 포함 | Next 16 |
