ALTER TABLE "personal"."push_subscriptions" ALTER COLUMN "p256dh" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "personal"."push_subscriptions" ALTER COLUMN "auth" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "personal"."push_subscriptions" ADD COLUMN "kind" text DEFAULT 'web' NOT NULL;