-- The worker this one replaces is still reviewing. Whatever it changes in several statements takes this
-- lock first or starts with the review, so it waits here holding nothing.
SELECT pg_advisory_xact_lock(7263001);--> statement-breakpoint
LOCK TABLE "review", "finding" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
-- It reads the two in either order, and a read that has one of them would wait for this, and this for it.
-- Postgres ends one of the two after a second, so before that this lets go of both and asks again.
DO $$
BEGIN
  PERFORM set_config('lock_timeout', '200ms', true);
  FOR attempt IN 1..100 LOOP
    BEGIN
      LOCK TABLE "review", "finding" IN ACCESS EXCLUSIVE MODE;
      EXIT;
    EXCEPTION WHEN lock_not_available THEN
      IF attempt = 100 THEN RAISE; END IF;
      PERFORM pg_sleep(0.05);
    END;
  END LOOP;
  PERFORM set_config('lock_timeout', '0', true);
END $$;--> statement-breakpoint
ALTER TABLE "finding" ADD COLUMN "recheck" text;--> statement-breakpoint
ALTER TABLE "finding" ADD COLUMN "recheck_reason" text;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "base_ref" text;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "withdrawn_since_last_round" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "remarks" text[] DEFAULT '{}' NOT NULL;
