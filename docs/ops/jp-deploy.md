# 일본판 배포 절차 (onday-jp)

> 2026-11-19 작성. 계획서 `docs/work-plans/2026-11-18-일본-우선-출시-Expo앱.md` W3. 배포·운영 DB·계정은 사용자 확인 대상.

## 지금 상태 (2026-11-19)

| 항목 | 상태 |
|---|---|
| Vercel 프로젝트 `onday-jp`(팀 easyonechon) | **생성됨** `prj_9QwyqdiI2SdTtyeHAsGMDpEy8KXF`. 배포 0, env는 자동 OIDC 토큰뿐 |
| 배포용 작업 폴더 | `.claude/worktrees/jp-deploy`(git worktree, `onday-jp`에 link). 메인 폴더는 `onday`(미국)에 link — 섞지 않는다 |
| `PRODUCT=jp` 빌드 | 로컬 `next build` 통과, 콘텐츠 `validate` OK(63 files) |
| 가격 500엔·선톡 cron JP 대상 | 코드 커밋 `8e51262` |
| Neon DB(jp) | **생성됨**(사용자 OK 2026-11-19) `neon-onday-jp`, 호스트 `ep-wild-rice-…`(us-east-1, 미국 DB `ep-muddy-brook-…`와 별개). 마이그레이션 0000~0008·`roles.sql` 14문장·콘텐츠 적재(characters ihan·isol·yeonhu, canon 85, media 58) 완료 |
| Clerk(jp) | **생성됨** `clerk-onday-jp`(개발 인스턴스). 일본어 지역화·LINE·Google 로그인 설정은 대시보드에서(미완) |
| env(Production·Preview) | `PRODUCT=jp`, `CRON_SECRET`(값은 jp-deploy 폴더 `.data/tmp/jp-cron-secret.txt`), `VAPID_PUBLIC_KEY`·`VAPID_PRIVATE_KEY` 설정됨. 미설정: `VAPID_SUBJECT`, `NEXT_PUBLIC_APP_URL`, `SUPPORT_EMAIL`, `AI_GATEWAY_API_KEY`(없으면 OIDC로 동작, 한도 없음), Stripe 키 |
| Stripe(jp) | 미생성(미국은 샌드박스 `stripe-citrine-kettle`) |
| 법정 페이지 | 【要記入】 5곳(`src/app/legal/` tokushoho·terms·PrivacyJa) — 사용자 값 필요 |

## 순서 (DB 먼저 → 코드)

모든 `vercel` 명령은 `--cwd /Users/gim-yeonho/v/date/.claude/worktrees/jp-deploy`(또는 그 폴더에서) 실행한다.

1. **Neon**: `vercel integration add neon --name neon-onday-jp` → `DATABASE_URL` 등 자동 주입. 미국 DB와 완전히 분리(데이터 분리 결정).
2. **Clerk**: `vercel integration add clerk --name clerk-onday-jp` → 대시보드에서 일본어 지역화, 로그인 수단 LINE·Google(+이메일). 운영 인스턴스는 도메인이 있어야 한다.
3. **env**(Production·Preview): `PRODUCT=jp`, `CRON_SECRET`(새 값), `VAPID_PUBLIC_KEY`·`VAPID_PRIVATE_KEY`·`VAPID_SUBJECT`(`src/tools/vapid.ts`로 새로 생성), `NEXT_PUBLIC_APP_URL`(배포 주소), `SUPPORT_EMAIL`(사용자 결정), `AI_GATEWAY_API_KEY`(일본용 키를 따로 만들어 월 한도 설정 — 없으면 Vercel OIDC로 동작하나 한도가 없다).
4. **DB 준비**(jp Neon 대상, `vercel env pull`로 받은 env 파일로): `node --env-file=<jp env> --import tsx src/db/migrate.ts` → `sql/roles.sql` 적용 → `node --env-file=<jp env> --import tsx src/db/load-content.ts`.
5. **미리보기 배포**: `vercel deploy`(jp-deploy 폴더) → 가입·첫 장면·실모델 대화·설정 실화면.
6. **Stripe**: 일본 판매용 Stripe 계정(또는 같은 계정의 JPY) 연결 → `STRIPE_SECRET_KEY`·`STRIPE_WEBHOOK_SECRET`, 웹훅 주소 `<배포 주소>/api/stripe/webhook` 등록. 운영 키는 사용자가 넣는다.
7. **운영 배포**: `vercel deploy --prod` → `docs/deploy-log.md` 한 줄.
8. **선톡 cron**: GitHub 저장소 변수 `JP_APP_URL`, 시크릿 `JP_CRON_SECRET`(= jp `CRON_SECRET`).
9. 출시 전: 【要記入】 0건, 원어민 검수, 일본 법무 확인(特商法·APPI 국외 이전 고지).

## 사용자만 할 수 있는 것

- 特商法 값: 販売事業者·運営統括責任者·所在地·電話番号·メールアドレス(주소·전화 "청구 시 개시" 방식 여부), 약관의 관할 법원·제정일, 개인정보 문의처
- 문의 이메일 주소, 일본용 도메인(있으면)
- Stripe 운영 계정·키, Clerk 운영 인스턴스 소셜 로그인(LINE 채널·Google OAuth 자격)
- 일본어 원어민 검수자
