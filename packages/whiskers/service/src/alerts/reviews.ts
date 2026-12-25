import { findingTable, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  aliasedTable,
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  isNotNull,
  lt,
  lte,
  ne,
  notExists,
  or,
  type SQL,
  sql,
} from 'drizzle-orm'
import { nameOfPull } from '../review/github'
import { LOOP_HEADLINE } from '../review/render'
import { isPullRequestOfReview } from '../shared/review-state'
import { plural } from '../shared/words'
import { ALERT_MAX_FIRINGS } from './constants'
import { reviewFilters } from './scope'
import type {
  AlertCondition,
  AlertFiring,
  AlertNews,
  LoopTrigger,
  ReviewOutcomeTrigger,
  ReviewRow,
  TimeRange,
} from './types'
import { alertText, capPass } from './utils'

const other = aliasedTable(reviewTable, 'other_review')

const isSamePullRequest = and(
  eq(other.owner, reviewTable.owner),
  eq(other.repo, reviewTable.repo),
  eq(other.prNumber, reviewTable.prNumber),
)

const endsIn = (table: typeof reviewTable | typeof other, trigger: ReviewOutcomeTrigger): SQL =>
  trigger === 'review_failed' ? eq(table.status, 'failed') : eq(table.verdict, 'request_changes')

/** Once per push: one that is read again, because somebody asked, and ends the same is no news. */
export const outcomeFilter = (trigger: ReviewOutcomeTrigger): SQL[] => [
  endsIn(reviewTable, trigger),
  notExists(
    db
      .select({ one: sql`1` })
      .from(other)
      .where(
        and(
          isSamePullRequest,
          eq(other.headSha, reviewTable.headSha),
          endsIn(other, trigger),
          lt(other.completedAt, reviewTable.completedAt),
        ),
      ),
  ),
]

/** The verdict that stood before this review; a failed or superseded one never had a say. */
const previousVerdict = db
  .select({ verdict: other.loopVerdict })
  .from(other)
  .where(
    and(
      isSamePullRequest,
      isNotNull(other.loopVerdict),
      lt(other.completedAt, reviewTable.completedAt),
    ),
  )
  .orderBy(desc(other.completedAt))
  .limit(1)

/**
 * The review that brought its pull request to `trigger`. Every push is a new review, so the ones
 * that only repeat the verdict are left out: once per pull request, until that changes.
 */
export const turnsInto = (trigger: LoopTrigger): SQL[] => [
  eq(reviewTable.loopVerdict, trigger),
  sql`(${previousVerdict}) is distinct from ${trigger}`,
]

/** Nothing said otherwise since, and the pull request still waits for someone. */
const isStillSo = (trigger: LoopTrigger, now: Date): SQL[] => [
  notExists(
    db
      .select({ one: sql`1` })
      .from(other)
      .where(
        and(
          isSamePullRequest,
          ne(other.loopVerdict, trigger),
          gt(other.completedAt, reviewTable.completedAt),
          lte(other.completedAt, now),
        ),
      ),
  ),
  sql`coalesce(${pullRequestTable.state}, 'open') = 'open'`,
]

const openBlockers = db
  .select({ value: count() })
  .from(findingTable)
  .where(
    and(
      eq(findingTable.reviewId, reviewTable.id),
      or(eq(findingTable.severity, 'high'), eq(findingTable.severity, 'critical')),
    ),
  )

const finishedIn = ({ since, until }: TimeRange): SQL[] => [
  gt(reviewTable.completedAt, since),
  lte(reviewTable.completedAt, until),
]

async function reviewsWhere(condition: AlertCondition, ...filters: SQL[]): Promise<ReviewRow[]> {
  return await db
    .select({
      id: reviewTable.id,
      at: sql<Date>`${reviewTable.completedAt}`.mapWith(reviewTable.completedAt),
      owner: reviewTable.owner,
      repo: reviewTable.repo,
      prNumber: reviewTable.prNumber,
      title: reviewTable.title,
      summary: reviewTable.summary,
      round: reviewTable.round,
      loopVerdict: reviewTable.loopVerdict,
      unreadFiles: reviewTable.unreadFiles,
      blockers: sql<number>`(${openBlockers})`.mapWith(Number),
    })
    .from(reviewTable)
    .leftJoin(pullRequestTable, isPullRequestOfReview)
    .where(and(...reviewFilters(condition), ...filters))
    .orderBy(asc(reviewTable.completedAt))
    .limit(ALERT_MAX_FIRINGS + 1)
}

function firingOf(
  review: ReviewRow,
  trigger: ReviewOutcomeTrigger | LoopTrigger,
  title: string,
  detail: string | null,
): AlertFiring {
  return {
    title: `${title}: ${nameOfPull(review)}`,
    text: alertText(review.title ?? nameOfPull(review), detail),
    path: `https://github.com/${review.owner}/${review.repo}/pull/${review.prNumber}`,
    trigger,
    subject: { kind: 'review', ref: review.id },
    projectId: null,
  }
}

export async function finishedReviews(
  condition: AlertCondition,
  trigger: ReviewOutcomeTrigger,
  range: TimeRange,
): Promise<AlertNews> {
  const rows = await reviewsWhere(condition, ...finishedIn(range), ...outcomeFilter(trigger))
  const { shown, cursor } = capPass(rows, range.until)
  const firings = shown.map((review) =>
    trigger === 'review_failed'
      ? firingOf(review, trigger, 'Review failed', review.summary)
      : firingOf(review, trigger, headlineOf(review), blockersOf(review)),
  )
  return { firings, cursor }
}

/** What the check of the same push says. */
const headlineOf = ({ loopVerdict }: ReviewRow) => LOOP_HEADLINE[loopVerdict ?? 'needs_changes']

const blockersOf = ({ blockers }: ReviewRow) =>
  blockers > 0 ? `${plural(blockers, 'blocking finding')} open` : null

const unreadOf = ({ unreadFiles }: ReviewRow) =>
  unreadFiles.length > 0 ? `${plural(unreadFiles.length, 'file')} not read in full` : null

function loopFiring(review: ReviewRow, trigger: LoopTrigger): AlertFiring {
  const round = review.round ? `Round ${review.round}` : null
  if (trigger === 'mergeable') {
    const how = `${round ?? 'Reviewed'} · nothing blocks`
    return firingOf(review, trigger, LOOP_HEADLINE.mergeable, how)
  }
  const state = [round, blockersOf(review), unreadOf(review)].filter(Boolean).join(' · ')
  return firingOf(review, trigger, LOOP_HEADLINE.needs_human, state || null)
}

/** Pull requests the loop just handed to a person, or just cleared for a merge. */
export async function settledPullRequests(
  condition: AlertCondition,
  trigger: LoopTrigger,
  range: TimeRange,
): Promise<AlertNews> {
  const rows = await reviewsWhere(
    condition,
    ...finishedIn(range),
    ...turnsInto(trigger),
    ...isStillSo(trigger, range.until),
  )
  const { shown, cursor } = capPass(rows, range.until)
  return { firings: shown.map((review) => loopFiring(review, trigger)), cursor }
}

/** The pull request of one review whose verdict was just moved, if it was moved to `trigger`. */
export async function revisedPullRequest(
  condition: AlertCondition,
  trigger: LoopTrigger,
  reviewId: string,
  now: Date,
): Promise<AlertFiring[]> {
  const rows = await reviewsWhere(
    condition,
    eq(reviewTable.id, reviewId),
    eq(reviewTable.loopVerdict, trigger),
    ...isStillSo(trigger, now),
  )
  return rows.map((review) => loopFiring(review, trigger))
}
