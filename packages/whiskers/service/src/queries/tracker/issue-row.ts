import { type Issue, issueTable } from '@code-whiskers/whiskers-domain'
import { sql } from 'drizzle-orm'
import { withoutCredentials } from '../../shared/credentials'
import { TREND_DAYS } from '../shared/trend'
import { getIssueStats } from './issue-stats'
import type { IssueRow } from './types'
import { badgesOf, isReturnedIssue } from './utils'

/**
 * The stored one; the oldest event only answers for an issue a worker from before that column
 * opened. `last_release` says one of them names a release: the search reads them all otherwise.
 * Raw SQL on purpose: drizzle renders a correlated subquery's columns unqualified, so
 * `issue_id = id` would resolve both sides against event.
 */
export const FIRST_RELEASE = sql<string | null>`coalesce("issue"."first_release", case
  when "issue"."last_release" is not null then (
    select e.release from event e
    where e.issue_id = "issue"."id" and e.release is not null
    order by e.received_at asc limit 1
  )
end)`

/** The release whose event the issue reopened on: the newest at or before the regression. */
export const REGRESSED_RELEASE = sql<string | null>`(
  select e.release from event e
  where e.issue_id = "issue"."id" and e.received_at <= "issue"."regressed_at"
  order by e.received_at desc limit 1
)`

export const ISSUE_ROW_COLUMNS = {
  issue: issueTable,
  firstRelease: FIRST_RELEASE,
  regressedRelease: sql<
    string | null
  >`case when "issue"."regressed_at" is not null then ${REGRESSED_RELEASE} end`,
}

/** Issues as a reader sees them: badges and a 14-day trend, from one stats query for all. */
export async function toIssueRows(
  rows: (Pick<IssueRow, 'firstRelease' | 'regressedRelease'> & { issue: Issue })[],
  now: Date,
): Promise<IssueRow[]> {
  const stats = await getIssueStats(
    rows.map(({ issue }) => issue.id),
    now,
  )
  return rows.map(({ issue, firstRelease, regressedRelease }) => {
    const issueStats = stats.get(issue.id)
    const lastHourEvents = issueStats?.lastHourEvents ?? 0
    const previousWeekEvents = issueStats?.previousWeekEvents ?? 0
    return {
      ...issue,
      // The key is made of the text as it was sent, and so was a title once.
      fingerprint: withoutCredentials(issue.fingerprint),
      title: withoutCredentials(Bun.stripANSI(issue.title)),
      firstRelease,
      regressedRelease,
      trend: issueStats?.trend ?? new Array<number>(TREND_DAYS).fill(0),
      lastHourEvents,
      badges: badgesOf({ ...issue, lastHourEvents, previousWeekEvents }, now),
      isReturned: isReturnedIssue(issue, now),
    }
  })
}
