-- Written by hand but for its last statement. The worker this one replaces is still reviewing. Whatever
-- it changes in several statements takes this lock first or starts with the review, so it waits here
-- holding nothing.
SELECT pg_advisory_xact_lock(7263001);--> statement-breakpoint
-- Everybody who asks for a review from here on waits behind this: so it waits for a moment, lets them
-- pass and asks again.
DO $$
BEGIN
  PERFORM set_config('lock_timeout', '200ms', true);
  FOR attempt IN 1..100 LOOP
    BEGIN
      LOCK TABLE "review" IN ACCESS EXCLUSIVE MODE;
      EXIT;
    EXCEPTION WHEN lock_not_available THEN
      IF attempt = 100 THEN RAISE; END IF;
      PERFORM pg_sleep(0.05);
    END;
  END LOOP;
  PERFORM set_config('lock_timeout', '0', true);
END $$;--> statement-breakpoint
ALTER TABLE "review" ADD COLUMN "answered" jsonb DEFAULT '[]'::jsonb NOT NULL;
