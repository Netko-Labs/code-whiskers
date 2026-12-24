import { sql } from 'drizzle-orm'

/** Above any `event_count` (a 4-byte integer), so an open issue outranks every closed one. */
export const OPEN_ISSUE_RANK = 2 ** 32

/** Newest events of an issue whose frames are read for suspect commits. */
export const SUSPECT_EVENT_SAMPLE = 5

/** The release whose event the issue reopened on: the newest at or before the regression. */
export const REGRESSED_RELEASE = sql<string | null>`(
  select e.release from event e
  where e.issue_id = "issue"."id" and e.received_at <= "issue"."regressed_at"
  order by e.received_at desc limit 1
)`
