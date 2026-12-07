-- 0010 되돌리기(수동 실행). drizzle 마이그레이터는 읽지 않는다. 적용 뒤 __drizzle_migrations의 0010 행도 지워야 재적용된다.
ALTER TABLE "billing"."llm_usage" DROP COLUMN IF EXISTS "cache_write";
