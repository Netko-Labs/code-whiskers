-- The worker this one replaces still deletes projects, and their issues with them: this waits for it
-- at the project, holding nothing. Not at the issues too: ingest reads one before it writes it, and
-- a lock that lets it read but not write would have the two wait for each other.
LOCK TABLE "project" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
ALTER TABLE "issue" ADD COLUMN "unarchived_at" timestamp;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "repository_linked_at" timestamp;
