import { findingTable, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  aliasedTable,
  and,
  asc,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notExists,
  or,
  type SQL,
  sql,
} from 'drizzle-orm'
import { getLoopHistory } from '../queries'
import { dismissedAmong } from '../review/dismissed'
import { nameOfPull } from '../review/github'
import { BLOCKING_SEVERITIES, LOOP_HEADLINE } from '../review/render'
import { isPullRequestOfReview, isSameRepository } from '../shared/review-state'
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
const known = aliasedTable(findingTable, 'known_finding')

const isSamePullRequest = and(
  eq(other.owner, reviewTable.owner),
  eq(other.repo, reviewTable.repo),
  eq(other.prNumber, reviewTable.prNumber),
  isSameRepository(other.repositoryId, reviewTable.repositoryId),
)

/** What the review before this one said; a failed or superseded one never had a say. */
const lastSaid = (column: typeof other.id | typeof other.loopVerdict | typeof other.round) =>
  db
    .select({ said: column })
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

const isBlocker = ({ severity }: typeof findingTable) =>
  or(eq(severity, 'high'), eq(severity, 'critical'))

const newBlockers = db
  .select({ one: sql`1` })
  .from(findingTable)
  .leftJoin(
    known,
    and(
      eq(known.reviewId, lastSaid(other.id)),
      isBlocker(known),
      eq(known.fingerprint, findingTable.fingerprint),
    ),
  )
  .where(and(eq(findingTable.reviewId, reviewTable.id), isBlocker(findingTable), isNull(known.id)))

/** Once per push: one that is read again, because somebody asked, and fails again is no news. */
const isFirstToFail = notExists(
  db
    .select({ one: sql`1` })
    .from(other)
    .where(
      and(
        isSamePullRequest,
        eq(other.headSha, reviewTable.headSha),
        eq(other.status, 'failed'),
        lt(other.completedAt, reviewTable.completedAt),
      ),
    ),
)

/** Once per round. One that goes on, as after a rebase, is news again for a blocker new in it. */
const isNewlyBlocked = sql`(((${lastSaid(other.round)}) = ${reviewTable.round}) is not true or exists (${newBlockers}))`

export const outcomeFilter = (trigger: ReviewOutcomeTrigger): SQL[] =>
  trigger === 'review_failed'
    ? [eq(reviewTable.status, 'failed'), isFirstToFail]
    : [eq(reviewTable.verdict, 'request_changes'), isNewlyBlocked]

/**
 * The review that brought its pull request to `trigger`. Every push is a new review, so the ones
 * that only repeat the verdict are left out: once per pull request, until that changes.
 */
export const turnsInto = (trigger: LoopTrigger): SQL[] => [
  eq(reviewTable.loopVerdict, trigger),
  sql`(${lastSaid(other.loopVerdict)}) is distinct from ${trigger}`,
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
  const firings = await Promise.all(
    shown.map(async (review) =>
      trigger === 'review_failed'
        ? firingOf(review, trigger, 'Review failed', review.summary)
        : firingOf(review, trigger, headlineOf(review), await blockersOf(review)),
    ),
  )
  return { firings, cursor }
}

/** What the check of the same push says. */
const headlineOf = ({ loopVerdict }: ReviewRow) => LOOP_HEADLINE[loopVerdict ?? 'needs_changes']

/** One dismissed in the console keeps its row on the review, and is not open. */
async function blockersOf({ id, owner, repo, prNumber }: ReviewRow): Promise<string | null> {
  const history = await getLoopHistory(owner, repo, prNumber)
  const isDismissed = await dismissedAmong(`${owner}/${repo}`, history)
  const { length } = history.findings.filter(
    (row) => row.reviewId === id && BLOCKING_SEVERITIES.has(row.severity) && !isDismissed(row),
  )
  return length > 0 ? `${plural(length, 'blocking finding')} open` : null
}

const unreadOf = ({ unreadFiles }: ReviewRow) =>
  unreadFiles.length > 0 ? `${plural(unreadFiles.length, 'file')} not read in full` : null

async function loopFiring(review: ReviewRow, trigger: LoopTrigger): Promise<AlertFiring> {
  const round = review.round ? `Round ${review.round}` : null
  if (trigger === 'mergeable') {
    const how = `${round ?? 'Reviewed'} · nothing blocks`
    return firingOf(review, trigger, LOOP_HEADLINE.mergeable, how)
  }
  const state = [round, await blockersOf(review), unreadOf(review)].filter(Boolean).join(' · ')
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
  return { firings: await Promise.all(shown.map((row) => loopFiring(row, trigger))), cursor }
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
  return await Promise.all(rows.map((review) => loopFiring(review, trigger)))
}
