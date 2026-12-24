import {
  type Finding,
  findingTable,
  type ReviewListItem,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc, count, eq, inArray } from 'drizzle-orm'
import { isReviewOf, only } from '../../shared/review-state'
import { listReviews } from './list-reviews'

/** A PR rarely sees more pushes than this; older ones fall off the timeline, not the database. */
const PUSH_LIMIT = 100

export type PullRequestReviews = {
  pushes: ReviewListItem[]
  findings: Finding[]
  total: number
}

/** Every reviewed push of the pull request `reviewId` belongs to, newest first, with all findings. */
export const getPullRequestReviews = async (
  reviewId: string,
): Promise<PullRequestReviews | undefined> => {
  const anchor = await db
    .select({ owner: reviewTable.owner, repo: reviewTable.repo, prNumber: reviewTable.prNumber })
    .from(reviewTable)
    .where(eq(reviewTable.id, reviewId))
    .then(([row]) => row)
  if (!anchor) return undefined

  const [pushes, { total }] = await Promise.all([
    listReviews(isReviewOf(anchor), PUSH_LIMIT),
    db.select({ total: count() }).from(reviewTable).where(isReviewOf(anchor)).then(only),
  ])
  const findings = await db
    .select()
    .from(findingTable)
    .where(
      inArray(
        findingTable.reviewId,
        pushes.map((push) => push.id),
      ),
    )
    .orderBy(asc(findingTable.file), asc(findingTable.line))
  return { pushes, findings, total }
}
