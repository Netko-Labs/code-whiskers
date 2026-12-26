import { eventTable, issueTable, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  and,
  desc,
  eq,
  exists,
  gt,
  isNull,
  lte,
  ne,
  notInArray,
  or,
  type SQL,
  sql,
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { UNTITLED_EVENT } from '../tracker'
import { ALERT_MAX_FIRINGS } from './constants'
import { firstMatches, issuePath } from './issues'
import { eventDetails, projectScope } from './scope'
import type { AlertCondition, AlertNews, TimeRange } from './types'
import { capPass, hasEventFilter } from './utils'

const ran = alias(eventTable, 'ran')
const known = alias(releaseTable, 'known_release')
const cameBackIn = alias(releaseTable, 'came_back_in')

/** The event an issue came back on: the newest there was by then. */
const cause = db
  .select({
    environment: eventTable.environment,
    release: eventTable.release,
    level: eventTable.level,
  })
  .from(eventTable)
  .where(
    and(eq(eventTable.issueId, issueTable.id), lte(eventTable.receivedAt, issueTable.regressedAt)),
  )
  .orderBy(desc(eventTable.receivedAt))
  .limit(1)
  .as('cause')

const causeIs = (condition?: SQL) => exists(db.select({ one: sql`1` }).from(cause).where(condition))

/** Issues that came back on an event this rule is about. */
export const reopenedBy = (condition: AlertCondition): SQL[] => [
  projectScope(condition, issueTable.projectId),
  ...(hasEventFilter(condition) ? [causeIs(and(...eventDetails(condition, cause)))] : []),
]

/**
 * Releases older than the one an issue came back in that already ran where the rule looks. They go
 * on failing there until something newer arrives, and that is not the fix failing.
 */
const stillInTheWild = (condition: AlertCondition) =>
  db
    .select({ version: known.version })
    .from(known)
    .innerJoin(
      cameBackIn,
      and(eq(cameBackIn.projectId, known.projectId), gt(cameBackIn.firstSeen, known.firstSeen)),
    )
    .where(
      and(
        eq(known.projectId, issueTable.projectId),
        causeIs(eq(cause.release, cameBackIn.version)),
        exists(
          db
            .select({ one: sql`1` })
            .from(ran)
            .where(
              and(
                eq(ran.projectId, known.projectId),
                eq(ran.release, known.version),
                lte(ran.receivedAt, issueTable.regressedAt),
                condition.environment ? eq(ran.environment, condition.environment) : undefined,
              ),
            ),
        ),
      ),
    )

/**
 * Issues that came back where the rule does not look, by the first event since then where it does:
 * what fails again in staging on Monday is in production on Tuesday.
 */
export const laterReturns = (
  condition: AlertCondition,
  range: TimeRange,
  limit: number,
  status = ne(issueTable.status, 'archived'),
) =>
  firstMatches(condition, range, limit, {
    events: [
      gt(eventTable.receivedAt, issueTable.regressedAt),
      or(isNull(eventTable.release), notInArray(eventTable.release, stillInTheWild(condition))),
    ],
    issues: [
      status,
      or(isNull(issueTable.unarchivedAt), gt(issueTable.regressedAt, issueTable.unarchivedAt)),
      causeIs(sql`(${and(...eventDetails(condition, cause))}) is not true`),
    ],
  })

/** Studio alerts on the event that opened an issue again, and only the rules which that one passes. */
export async function returnedIssues(
  condition: AlertCondition,
  range: TimeRange,
): Promise<AlertNews> {
  if (!hasEventFilter(condition)) return { firings: [], through: null }
  const rows = await laterReturns(
    condition,
    range,
    ALERT_MAX_FIRINGS + 1,
    eq(issueTable.status, 'unresolved'),
  )
  return capPass(rows, ({ id, title, projectId, release, environment }) => ({
    title: `Regressed: ${title.trim() || UNTITLED_EVENT}`,
    text: `${['Back after a resolve', release && `in ${release}`, environment].filter(Boolean).join(' · ')}.`,
    path: issuePath(id),
    trigger: 'issue_regressed',
    subject: { kind: 'issue', ref: id },
    projectId,
  }))
}
