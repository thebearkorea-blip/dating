-- 0009 되돌리기(수동 실행). drizzle 마이그레이터는 읽지 않는다. 적용 뒤 __drizzle_migrations의 0009 행도 지워야 재적용된다.
-- expo 행(p256dh·auth가 NULL)을 먼저 지워야 NOT NULL을 되돌릴 수 있다.
DELETE FROM "personal"."push_subscriptions" WHERE "kind" = 'expo';
ALTER TABLE "personal"."push_subscriptions" ALTER COLUMN "p256dh" SET NOT NULL;
ALTER TABLE "personal"."push_subscriptions" ALTER COLUMN "auth" SET NOT NULL;
ALTER TABLE "personal"."push_subscriptions" DROP COLUMN IF EXISTS "kind";
