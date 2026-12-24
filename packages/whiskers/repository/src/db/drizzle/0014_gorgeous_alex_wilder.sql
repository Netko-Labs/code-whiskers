-- All pending migrations are one transaction, and the worker this one replaces still runs. Deleting a
-- project locks it before its events and issues, so this waits there too, holding nothing. Ingest
-- passes: it only reads the project row.
LOCK TABLE "project" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
ALTER TABLE "issue" ADD COLUMN "first_release" text;--> statement-breakpoint
-- The oldest event still stored names it; whatever retention already deleted is gone.
UPDATE "issue" SET "first_release" = "f"."release"
FROM (
	SELECT DISTINCT ON ("issue_id") "issue_id", "release" FROM "event"
	WHERE "release" IS NOT NULL ORDER BY "issue_id", "received_at"
) "f"
WHERE "issue"."id" = "f"."issue_id";
