import {
  type PullRequest,
  pullRequestTable,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, asc, count, desc, eq, inArray, isNotNull, lt, lte, ne, sql } from 'drizzle-orm'
import {
  isPullRequest,
  isPullRequestOfReview,
  isReviewOf,
  type ReviewedPull,
} from '../../shared/review-state'
import type { BandedPull, LayersBeside, StackPlace } from './types'

/** Where GitHub last said that this pull request is in a stack; null when it stands alone. */
export const getStackPlace = async (pull: ReviewedPull): Promise<StackPlace | null> => {
  const [row] = await db
    .select({ stack: pullRequestTable.stackNumber, layer: pullRequestTable.stackPosition })
    .from(pullRequestTable)
    .where(isPullRequest(pull))
    .limit(1)
  return row?.stack ? { stack: row.stack, layer: row.layer } : null
}

const newestReview = db
  .select({ id: reviewTable.id })
  .from(reviewTable)
  .where(isPullRequestOfReview)
  .orderBy(desc(reviewTable.createdAt))
  .limit(1)
  .as('newest_review')

/**
 * The layers right below and above it. GitHub does not tell when one leaves its stack: of two that
 * name the same place, the one it spoke of last has it.
 */
export const getLayersBeside = async (pull: BandedPull): Promise<LayersBeside> => {
  const { owner, repo, stackNumber, stackPosition } = pull
  if (!stackNumber || !stackPosition) return { layerBelow: null, layerAbove: null }
  const layers = await db
    .select({
      position: pullRequestTable.stackPosition,
      layer: {
        number: pullRequestTable.number,
        title: pullRequestTable.title,
        reviewId: newestReview.id,
      },
    })
    .from(pullRequestTable)
    .leftJoinLateral(newestReview, sql`true`)
    .where(
      and(
        eq(pullRequestTable.owner, owner),
        eq(pullRequestTable.repo, repo),
        eq(pullRequestTable.stackNumber, stackNumber),
        inArray(pullRequestTable.stackPosition, [stackPosition - 1, stackPosition + 1]),
      ),
    )
    .orderBy(desc(pullRequestTable.updatedAt))
  const layerAt = (place: number) =>
    layers.find(({ position }) => position === place)?.layer ?? null
  return { layerBelow: layerAt(stackPosition - 1), layerAbove: layerAt(stackPosition + 1) }
}

/** The open layers GitHub last told of below this one. */
export const countOpenLayersBelow = async (pull: PullRequest | null): Promise<number> => {
  if (!pull?.stackNumber || !pull.stackPosition) return 0
  const [row] = await db
    .select({ layers: count() })
    .from(pullRequestTable)
    .where(
      and(
        eq(pullRequestTable.owner, pull.owner),
        eq(pullRequestTable.repo, pull.repo),
        eq(pullRequestTable.stackNumber, pull.stackNumber),
        lt(pullRequestTable.stackPosition, pull.stackPosition),
        eq(pullRequestTable.state, 'open'),
      ),
    )
  return row?.layers ?? 0
}

/**
 * Whether GitHub may be about to push this layer of a stack: its commit goes into another branch than
 * when it was last looked at, which is what comes first when the layer below it is merged.
 */
export const isRebaseDue = async (review: Review): Promise<boolean> => {
  if (!review.baseRef) return false
  const [earlier] = await db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .innerJoin(pullRequestTable, isPullRequestOfReview)
    .where(
      and(
        isReviewOf(review),
        eq(reviewTable.headSha, review.headSha),
        ne(reviewTable.baseRef, review.baseRef),
        isNotNull(pullRequestTable.stackNumber),
      ),
    )
    .limit(1)
  return earlier !== undefined
}

/** Open pull requests that joined a stack, where nobody has seen yet whether their verdict counts. */
export const getDueStackLooks = async (by: Date, limit: number): Promise<PullRequest[]> =>
  await db
    .select()
    .from(pullRequestTable)
    .where(and(eq(pullRequestTable.state, 'open'), lte(pullRequestTable.stackDueAt, by)))
    .orderBy(asc(pullRequestTable.stackDueAt))
    .limit(limit)
