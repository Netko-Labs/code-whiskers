import { eventTable, issueTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, asc, count, desc, eq, gt, gte, lt, lte, sql } from 'drizzle-orm'
import { columnWithoutCredentials } from '../shared/credentials'
import { clip, plural } from '../shared/words'
import { UNTITLED_EVENT } from '../tracker'
import { ALERT_MAX_FIRINGS, ISSUE_SKEW_MS, LOUDEST_ISSUES } from './constants'
import { eventDetails, projectScope } from './scope'
import type { AlertCondition, AlertFiring, AlertNews, MatchLimits, TimeRange } from './types'
import { alertText, capPass, hasEventFilter, placeOf } from './utils'

export const issuePath = (id: string) => `/console/issues/${id}`
const TITLE = columnWithoutCredentials(issueTable.title)

const windowStart = (condition: AlertCondition, now: Date) =>
  new Date(now.getTime() - condition.windowMinutes * 60_000)

/** The earliest an issue can be stamped whose event arrived after `since`. */
const earliestStamp = (since: Date) => new Date(since.getTime() - ISSUE_SKEW_MS)

/**
 * Every read starts from the issues seen lately and walks their events by time. Nothing indexes
 * events by time alone, and a pass runs every minute: it must not read all there ever were.
 */
const seenSince = (since: Date) => gt(issueTable.lastSeen, earliestStamp(since))

/**
 * Issues whose first matching event arrived inside the range, oldest first. A bug that lived in
 * staging for a week is new to production the day it ships.
 */
export function firstMatches(
  condition: AlertCondition,
  { since, until }: TimeRange,
  limit: number,
  { events = [], issues = [] }: MatchLimits = {},
) {
  const isMatch = and(eq(eventTable.issueId, issueTable.id), ...eventDetails(condition), ...events)
  const first = db
    .select({
      at: eventTable.receivedAt,
      environment: eventTable.environment,
      release: eventTable.release,
    })
    .from(eventTable)
    .where(and(isMatch, gt(eventTable.receivedAt, since), lte(eventTable.receivedAt, until)))
    .orderBy(asc(eventTable.receivedAt))
    .limit(1)
    .as('first_match')
  // Bound to the match in the range, so an issue without one never has its history searched, and
  // newest first, so a known one is recognized by its last event instead of its first.
  const before = db
    .select({ at: eventTable.receivedAt })
    .from(eventTable)
    .where(and(isMatch, lt(eventTable.receivedAt, first.at)))
    .orderBy(desc(eventTable.receivedAt))
    .limit(1)
  return db
    .select({
      id: issueTable.id,
      title: TITLE,
      culprit: issueTable.culprit,
      projectId: issueTable.projectId,
      project: projectTable.name,
      at: first.at,
      environment: first.environment,
      release: first.release,
    })
    .from(issueTable)
    .innerJoin(projectTable, eq(projectTable.id, issueTable.projectId))
    .innerJoinLateral(first, sql`true`)
    .where(
      and(
        seenSince(since),
        // Old events are pruned, so without a filter only the issue's own date is proof.
        hasEventFilter(condition) ? undefined : gt(issueTable.firstSeen, earliestStamp(since)),
        projectScope(condition, issueTable.projectId),
        sql`(${before}) is null`,
        ...issues,
      ),
    )
    .orderBy(asc(first.at))
    .limit(limit)
}

export async function newIssues(condition: AlertCondition, range: TimeRange): Promise<AlertNews> {
  const rows = await firstMatches(condition, range, ALERT_MAX_FIRINGS + 1, {
    issues: [eq(issueTable.status, 'unresolved')],
  })
  return capPass(rows, (issue) => ({
    title: `New issue in ${issue.project}`,
    text: alertText(issue.title, issue.culprit, placeOf(issue)),
    path: issuePath(issue.id),
    trigger: 'new_issue',
    subject: { kind: 'issue', ref: issue.id },
    projectId: issue.projectId,
  }))
}

/** Issues with enough matching events inside the window; one a human set aside stays quiet. */
export async function frequentIssues(condition: AlertCondition, now: Date): Promise<AlertFiring[]> {
  const since = windowStart(condition, now)
  const events = count()
  const rows = await db
    .select({
      id: issueTable.id,
      title: TITLE,
      culprit: issueTable.culprit,
      projectId: issueTable.projectId,
      project: projectTable.name,
      events,
    })
    .from(eventTable)
    .innerJoin(issueTable, eq(issueTable.id, eventTable.issueId))
    .innerJoin(projectTable, eq(projectTable.id, issueTable.projectId))
    .where(
      and(
        seenSince(since),
        eq(issueTable.status, 'unresolved'),
        projectScope(condition, issueTable.projectId),
        gt(eventTable.receivedAt, since),
        ...eventDetails(condition),
      ),
    )
    .groupBy(issueTable.id, projectTable.name)
    .having(gte(events, condition.threshold))
    .orderBy(desc(events))
    .limit(ALERT_MAX_FIRINGS)
  return rows.map((issue) => ({
    title: `Issue spiking in ${issue.project}`,
    text: alertText(
      issue.title,
      issue.culprit,
      `${plural(issue.events, 'event')} in ${condition.windowMinutes} min (threshold ${condition.threshold})`,
    ),
    path: issuePath(issue.id),
    trigger: 'issue_frequency' as const,
    subject: { kind: 'issue' as const, ref: issue.id },
    projectId: issue.projectId,
  }))
}

/** What a noisy project is mostly made of, so the alert says more than a number. */
async function loudestIssues(condition: AlertCondition, projectId: string, now: Date) {
  const since = windowStart(condition, now)
  const events = count()
  const rows = await db
    .select({ title: TITLE, events })
    .from(eventTable)
    .innerJoin(issueTable, eq(issueTable.id, eventTable.issueId))
    .where(
      and(
        seenSince(since),
        eq(issueTable.projectId, projectId),
        gt(eventTable.receivedAt, since),
        ...eventDetails(condition),
      ),
    )
    .groupBy(issueTable.id)
    .orderBy(desc(events))
    .limit(LOUDEST_ISSUES)
  return rows.map((row) => `${row.events} × ${clip(row.title.trim() || UNTITLED_EVENT, 200)}`)
}

/** Projects with at least `threshold` matching events inside the window, the noisiest first. */
export async function busyProjects(condition: AlertCondition, now: Date): Promise<AlertFiring[]> {
  const since = windowStart(condition, now)
  const events = count()
  const rows = await db
    .select({ projectId: projectTable.id, project: projectTable.name, events })
    .from(eventTable)
    .innerJoin(issueTable, eq(issueTable.id, eventTable.issueId))
    .innerJoin(projectTable, eq(projectTable.id, issueTable.projectId))
    .where(
      and(
        seenSince(since),
        projectScope(condition, issueTable.projectId),
        gt(eventTable.receivedAt, since),
        ...eventDetails(condition),
      ),
    )
    .groupBy(projectTable.id)
    .having(gte(events, condition.threshold))
    .orderBy(desc(events))
    .limit(ALERT_MAX_FIRINGS)
  return await Promise.all(
    rows.map(async (row) => ({
      title: `${plural(row.events, 'error')} in ${condition.windowMinutes} min in ${row.project}`,
      text: alertText(
        `Over the threshold of ${condition.threshold}.`,
        ...(await loudestIssues(condition, row.projectId, now)),
      ),
      path: `/console/issues?scope=${encodeURIComponent(`project:${row.projectId}`)}`,
      trigger: 'error_rate' as const,
      subject: { kind: 'project' as const, ref: row.projectId },
      projectId: row.projectId,
    })),
  )
}
