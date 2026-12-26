import {
  ACTIVE_REVIEW_STATUSES,
  pullRequestTable,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, exists, gt, inArray, ne, or, type SQL, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { announce } from '../../realtime'
import {
  isPullRequestNamedLikeReview,
  isReviewOf,
  type ReviewedPull,
} from '../../shared/review-state'
import {
  ASKED_AGAIN_SUMMARY,
  CLOSED_SUMMARY,
  NO_ROUND,
  PAUSED_SUMMARY,
  PUSHED_OVER_SUMMARY,
} from './constants'
import type { ReviewUsage } from './types'

// These read the database, not what the caller last heard: two webhooks of one pull request can be
// handled at the same time, and the slower one must not close the review the newer one asked for.
// With another repository's pull request in its place a review has lost its point as well: GitHub
// would show it there.
const isPullNow = (condition: SQL) =>
  exists(
    db
      .select({ id: pullRequestTable.id })
      .from(pullRequestTable)
      .where(and(isPullRequestNamedLikeReview, condition)),
  )
const isClosed = isPullNow(ne(pullRequestTable.state, 'open'))
const isPushedOver = isPullNow(ne(pullRequestTable.headSha, reviewTable.headSha))

const newer = alias(reviewTable, 'newer')
const isAskedAgain = exists(
  db
    .select({ id: newer.id })
    .from(newer)
    .where(
      and(
        eq(newer.owner, reviewTable.owner),
        eq(newer.repo, reviewTable.repo),
        eq(newer.prNumber, reviewTable.prNumber),
        inArray(newer.status, ACTIVE_REVIEW_STATUSES),
        gt(newer.createdAt, reviewTable.createdAt),
      ),
    ),
)

const summary = sql<string>`case when ${isClosed} then ${CLOSED_SUMMARY}
  when ${isPushedOver} then ${PUSHED_OVER_SUMMARY} else ${ASKED_AGAIN_SUMMARY} end`

async function supersede(
  condition: SQL | undefined,
  summary: string | SQL<string>,
  usage: ReviewUsage = {},
): Promise<Review[]> {
  const closed = await db
    .update(reviewTable)
    .set({ ...NO_ROUND, ...usage, status: 'superseded', summary, completedAt: new Date() })
    .where(condition)
    .returning()
  if (closed.length > 0) announce('reviews')
  return closed
}

/** Takes the pull request's waiting reviews out of the queue if there is nothing left to review. */
export const dropOutdatedReviews = (pull: ReviewedPull): Promise<Review[]> =>
  supersede(
    and(isReviewOf(pull), eq(reviewTable.status, 'pending'), or(isClosed, isPushedOver)),
    summary,
  )

/** Closes a running review that lost its point; undefined while it still has one. */
export const supersedeOutdatedReview = async (
  id: string,
  usage: ReviewUsage,
): Promise<Review | undefined> => {
  const [review] = await supersede(
    and(
      eq(reviewTable.id, id),
      eq(reviewTable.status, 'running'),
      or(isClosed, isPushedOver, isAskedAgain),
    ),
    summary,
    usage,
  )
  return review
}

/** Null when it was closed meanwhile. */
export const supersedePausedReview = async (
  id: string,
  usage: ReviewUsage,
): Promise<Review | null> => {
  const [review] = await supersede(
    and(eq(reviewTable.id, id), eq(reviewTable.status, 'running')),
    PAUSED_SUMMARY,
    usage,
  )
  return review ?? null
}
