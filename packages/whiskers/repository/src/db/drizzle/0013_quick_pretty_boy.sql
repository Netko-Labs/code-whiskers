-- Not the generated order, because the previous worker serves while this runs. The slow statements come before the ALTERs,
-- which block every read of "review", and "finding" is locked before "review", the way inserting a finding locks them.
CREATE TABLE "pull_request" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"repo" text NOT NULL,
	"number" integer NOT NULL,
	"repository_id" bigint,
	"installation_id" bigint,
	"title" text,
	"author" text,
	"state" text DEFAULT 'open' NOT NULL,
	"is_draft" boolean DEFAULT false NOT NULL,
	"base_ref" text,
	"head_ref" text,
	"head_sha" text,
	"opened_at" timestamp,
	"closed_at" timestamp,
	"merged_at" timestamp,
	"updated_at" timestamp NOT NULL,
	"synced_at" timestamp
);
--> statement-breakpoint
CREATE UNIQUE INDEX "pull_request_number" ON "pull_request" USING btree ("owner","repo","number");--> statement-breakpoint
CREATE INDEX "pull_request_repository" ON "pull_request" USING btree ("repository_id");--> statement-breakpoint
CREATE INDEX "pull_request_state" ON "pull_request" USING btree ("state","updated_at");--> statement-breakpoint
CREATE INDEX "finding_review" ON "finding" USING btree ("review_id");--> statement-breakpoint
CREATE INDEX "review_pull_request" ON "review" USING btree ("owner","repo","pr_number","created_at");--> statement-breakpoint
CREATE INDEX "review_created" ON "review" USING btree ("created_at");
--> statement-breakpoint
-- Every pull request reviewed so far, from its newest review. GitHub has not confirmed the state yet: synced_at stays null.
INSERT INTO "pull_request" ("id", "owner", "repo", "number", "title", "author", "head_ref", "head_sha", "updated_at")
SELECT DISTINCT ON ("owner", "repo", "pr_number") gen_random_uuid(), "owner", "repo", "pr_number", "title", "author", "head_ref", "head_sha", coalesce("completed_at", "created_at")
FROM "review"
ORDER BY "owner", "repo", "pr_number", "created_at" DESC
ON CONFLICT DO NOTHING;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "repository_id" bigint;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "installation_id" bigint;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "memory_skipped" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "unread_files" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "verify_model" text;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "cached_input_tokens" integer;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "turns" integer;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "cost_usd" double precision;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "heartbeat_at" timestamp;--> statement-breakpoint
CREATE INDEX "review_repository" ON "review" USING btree ("repository_id");
