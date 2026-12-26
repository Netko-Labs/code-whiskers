import { eventTable, issueTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, asc, count, desc, eq, gt, gte, lte, max, type SQL, sql } from 'drizzle-orm'
import { DAY_MS } from '../shared/time'
import { PREVIEW_DAYS, PREVIEW_ROW_CAP } from './constants'
import { firstMatches } from './issues'
import { historyOf, recentOf } from './preview-history'
import { laterReturns, reopenedBy } from './returns'
import { outcomeFilter, turnsInto } from './reviews'
import { eventFilters, reviewFilters } from './scope'
import type {
  AlertCondition,
  AlertPreviewResult,
  AlertTrigger,
  PreviewFiring,
  RateTrigger,
  TimeRange,
} from './types'
import { dayCounts, hasEventFilter, throttledFirings } from './utils'

const isRateTrigger = (trigger: AlertTrigger): trigger is RateTrigger =>
  trigger === 'issue_frequency' || trigger === 'error_rate'

/** Tumbling windows stand in for the sliding one the loop uses: close enough to plan with. */
function rateWindows(condition: AlertCondition, trigger: RateTrigger, { since, until }: TimeRange) {
  // Inlined, not bound: GROUP BY must repeat the select expression exactly, placeholders included.
  const seconds = sql.raw(String(Math.trunc(condition.windowMinutes) * 60))
  const at = sql<Date>`to_timestamp(floor(extract(epoch from ${eventTable.receivedAt}) / ${seconds}) * ${seconds})`
  const key = trigger === 'issue_frequency' ? eventTable.issueId : eventTable.projectId
  return db
    .select({
      key: sql<string>`${key}`.as('key'),
      at: at.as('at'),
      events: count().as('events'),
    })
    .from(eventTable)
    .innerJoin(issueTable, eq(issueTable.id, eventTable.issueId))
    .where(
      and(
        gt(eventTable.receivedAt, since),
        lte(eventTable.receivedAt, until),
        trigger === 'issue_frequency' ? eq(issueTable.status, 'unresolved') : undefined,
        ...eventFilters(condition),
      ),
    )
    .groupBy(key, at)
    .as('rate_window')
}

/** Every window that held, before the action interval thins them out. */
async function loudWindows(condition: AlertCondition, trigger: RateTrigger, range: TimeRange) {
  const windows = rateWindows(condition, trigger, range)
  const rows = await db
    .select({ key: windows.key, at: windows.at })
    .from(windows)
    .where(gte(windows.events, condition.threshold))
    .orderBy(desc(windows.at))
    .limit(PREVIEW_ROW_CAP)
  const kind = trigger === 'issue_frequency' ? ('issue' as const) : ('project' as const)
  return rows.map((row) => ({ at: new Date(row.at), kind, ref: String(row.key) }))
}

async function busiestWindow(condition: AlertCondition, trigger: RateTrigger, range: TimeRange) {
  const windows = rateWindows(condition, trigger, range)
  const [row] = await db.select({ value: max(windows.events) }).from(windows)
  return Number(row?.value ?? 0)
}

async function issueFirings(condition: AlertCondition, range: TimeRange): Promise<PreviewFiring[]> {
  const rows = await firstMatches(condition, range, PREVIEW_ROW_CAP)
  return rows.map(({ id, at }) => ({ at, kind: 'issue', ref: id }))
}

async function regressions(condition: AlertCondition, range: TimeRange): Promise<PreviewFiring[]> {
  const { since, until } = range
  const reopened = await db
    .select({ ref: issueTable.id, at: issueTable.regressedAt })
    .from(issueTable)
    .where(
      and(
        gt(issueTable.regressedAt, since),
        lte(issueTable.regressedAt, until),
        ...reopenedBy(condition),
      ),
    )
    .orderBy(asc(issueTable.regressedAt))
    .limit(PREVIEW_ROW_CAP)
  const later = hasEventFilter(condition)
    ? await laterReturns(condition, range, PREVIEW_ROW_CAP)
    : []
  return [...reopened, ...later.map(({ id, at }) => ({ ref: id, at }))].flatMap(({ ref, at }) =>
    at ? [{ at, kind: 'issue', ref, isReturn: true }] : [],
  )
}

async function reviews(condition: AlertCondition, { since, until }: TimeRange, filters: SQL[]) {
  const rows = await db
    .select({ ref: reviewTable.id, at: reviewTable.completedAt })
    .from(reviewTable)
    .where(
      and(
        gt(reviewTable.completedAt, since),
        lte(reviewTable.completedAt, until),
        ...reviewFilters(condition),
        ...filters,
      ),
    )
    .orderBy(asc(reviewTable.completedAt))
    .limit(PREVIEW_ROW_CAP)
  return rows.flatMap(({ ref, at }) => (at ? [{ at, kind: 'review' as const, ref }] : []))
}

function matchesOf(
  trigger: AlertTrigger,
  condition: AlertCondition,
  range: TimeRange,
): Promise<PreviewFiring[]> {
  switch (trigger) {
    case 'new_issue':
      return issueFirings(condition, range)
    case 'issue_regressed':
      return regressions(condition, range)
    case 'issue_frequency':
    case 'error_rate':
      return loudWindows(condition, trigger, range)
    case 'review_failed':
    case 'blocking_review':
      return reviews(condition, range, outcomeFilter(trigger))
    case 'needs_human':
    case 'mergeable':
      return reviews(condition, range, turnsInto(trigger))
  }
}

/** How often a condition would have fired over the last week, on the history it would have read. */
export async function previewCondition(
  condition: AlertCondition,
  now = new Date(),
): Promise<AlertPreviewResult> {
  const range = { since: new Date(now.getTime() - PREVIEW_DAYS * DAY_MS), until: now }
  const rate = condition.triggers.find(isRateTrigger)
  const matches = await Promise.all(
    condition.triggers.map((trigger) => matchesOf(trigger, condition, range)),
  )
  const firings = throttledFirings(matches.flat(), condition.actionIntervalMinutes)
  const [history, recent, peak] = await Promise.all([
    historyOf(condition, firings, range),
    recentOf(firings),
    rate ? busiestWindow(condition, rate, range) : null,
  ])
  return {
    count: firings.length,
    days: dayCounts(
      firings.map(({ at }) => at),
      now,
      PREVIEW_DAYS,
    ),
    isCapped: matches.some((found) => found.length >= PREVIEW_ROW_CAP),
    history,
    peak,
    recent,
  }
}
