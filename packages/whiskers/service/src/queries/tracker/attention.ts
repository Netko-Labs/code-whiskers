import { issueTable, TEST_EVENT_FINGERPRINT } from '@code-whiskers/whiskers-domain'
import { and, eq, gt, gte, ne, or, type SQL, sql } from 'drizzle-orm'
import { HOUR_MS } from '../../shared/time'
import {
  NEW_ISSUE_WINDOW_MS,
  REGRESSED_WINDOW_MS,
  RETURNED_WINDOW_MS,
  SPIKE_BASELINE_HOURS,
  SPIKE_FACTOR,
  SPIKE_MIN_EVENTS,
} from './constants'

/** What a test event opened proves that events arrive; it is no problem anybody has to solve. */
const isReal = ne(issueTable.fingerprint, TEST_EVENT_FINGERPRINT)

// Raw SQL on purpose, as in issue-row.ts: drizzle renders a subquery's columns unqualified.
function eventsSince(from: Date, to?: Date): SQL {
  const before = to ? sql`and e.received_at < ${to.toISOString()}::timestamp` : sql``
  return sql`(
    select count(*) from event e
    where e.issue_id = "issue"."id" and e.received_at >= ${from.toISOString()}::timestamp ${before}
  )`
}

/** The week is only counted for an issue that is loud right now. */
function isSpiking(now: Date): SQL | undefined {
  const hourAgo = new Date(now.getTime() - HOUR_MS)
  const weekAgo = new Date(hourAgo.getTime() - SPIKE_BASELINE_HOURS * HOUR_MS)
  const lastHour = eventsSince(hourAgo)
  return and(
    gte(issueTable.lastSeen, hourAgo),
    sql`case when ${lastHour} > ${SPIKE_MIN_EVENTS}
      then ${lastHour} > ${SPIKE_FACTOR} * ${eventsSince(weekAgo, hourAgo)} / ${SPIKE_BASELINE_HOURS}::float8
      else false end`,
  )
}

/** What the inbox holds: the open issues that carry a badge, asked of the whole table. */
export function needsAttention(now: Date): SQL | undefined {
  const since = (windowMs: number) => new Date(now.getTime() - windowMs)
  return and(
    eq(issueTable.status, 'unresolved'),
    isReal,
    or(
      gt(issueTable.firstSeen, since(NEW_ISSUE_WINDOW_MS)),
      gt(issueTable.regressedAt, since(REGRESSED_WINDOW_MS)),
      gt(issueTable.unarchivedAt, since(RETURNED_WINDOW_MS)),
      isSpiking(now),
    ),
  )
}
