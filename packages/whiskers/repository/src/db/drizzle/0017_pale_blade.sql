-- The worker this one replaces is still ingesting, and starts each write in one of these tables. It
-- waits there holding nothing; further on, it and this migration would wait for each other.
LOCK TABLE "project", "issue", "log_line", "span" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "last_event_at" timestamp;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "last_log_at" timestamp;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "last_span_at" timestamp;--> statement-breakpoint
CREATE INDEX "event_project_release_environment" ON "event" USING btree ("project_id","release","environment");--> statement-breakpoint
-- One pass over what is still stored; from here on ingest keeps them. An issue outlives its events,
-- and the one the console's own test event makes says nothing about the app.
UPDATE "project" SET "last_event_at" = "seen"."at"
FROM (
	SELECT "project_id", max("last_seen") AS "at" FROM "issue"
	WHERE "fingerprint" <> 'codewhiskers-test-event' GROUP BY "project_id"
) "seen"
WHERE "seen"."project_id" = "project"."id";--> statement-breakpoint
UPDATE "project" SET "last_log_at" = "seen"."at"
FROM (SELECT "project_id", max("received_at") AS "at" FROM "log_line" GROUP BY "project_id") "seen"
WHERE "seen"."project_id" = "project"."id";--> statement-breakpoint
UPDATE "project" SET "last_span_at" = "seen"."at"
FROM (SELECT "project_id", max("start_time") AS "at" FROM "span" GROUP BY "project_id") "seen"
WHERE "seen"."project_id" = "project"."id";--> statement-breakpoint
-- "Send test event" used to name a release, which made one that never shipped. Its events forget the
-- name, and the release goes unless a deploy or an event of the app names it too.
UPDATE "event" "e" SET "release" = NULL FROM "issue" "i"
WHERE "i"."id" = "e"."issue_id" AND "i"."fingerprint" = 'codewhiskers-test-event';--> statement-breakpoint
UPDATE "issue" SET "first_release" = NULL, "last_release" = NULL WHERE "fingerprint" = 'codewhiskers-test-event';--> statement-breakpoint
DELETE FROM "release" "r"
WHERE "r"."version" = 'test'
	AND NOT EXISTS (SELECT 1 FROM "deploy" "d" WHERE "d"."release_id" = "r"."id")
	AND NOT EXISTS (
		SELECT 1 FROM "event" "e"
		WHERE "e"."project_id" = "r"."project_id" AND "e"."release" = "r"."version"
	);
