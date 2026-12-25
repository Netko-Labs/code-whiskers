ALTER TABLE "project" ADD COLUMN "repository_id" bigint;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "repository_owner_id" bigint;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "repository_known_as" text;