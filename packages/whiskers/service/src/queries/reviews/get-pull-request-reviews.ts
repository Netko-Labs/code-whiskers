import { type Finding, findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc, count, eq, inArray } from 'drizzle-orm'
import { dismissalsIn } from '../../review/dismissed'
import { dismissalsOf } from '../../review/settle'
import {
  answeredOn,
  isOfAnother,
  isReviewOf,
  only,
  type ReviewedPull,
} from '../../shared/review-state'
import { getLayersBeside, getPullRequest } from '../pull-requests'
import { listReviews } from './list-reviews'
import type { PullRequestReviews } from './types'

/** A PR rarely sees more pushes than this; older ones fall off the timeline, not the database. */
const PUSH_LIMIT = 100

const getPullWithLayers = async (reviewed: ReviewedPull): Promise<PullRequestReviews['pull']> => {
  const pull = await getPullRequest(reviewed)
  if (!pull || isOfAnother(pull, reviewed.repositoryId)) return null
  const { stackDueAt: _stackDueAt, ...shown } = pull
  return { ...shown, ...(await getLayersBeside(pull)) }
}

/**
 * Every reviewed push of the pull request `reviewId` belongs to, newest first, with all findings. A
 * finding can be dismissed under a title it no longer has, which only the worker can tell.
 */
export const getPullRequestReviews = async (
  reviewId: string,
): Promise<PullRequestReviews | undefined> => {
  const anchor = await db
    .select({
      owner: reviewTable.owner,
      repo: reviewTable.repo,
      prNumber: reviewTable.prNumber,
      repositoryId: reviewTable.repositoryId,
    })
    .from(reviewTable)
    .where(eq(reviewTable.id, reviewId))
    .then(([row]) => row)
  if (!anchor) return undefined

  const [pull, pushes, { total }] = await Promise.all([
    getPullWithLayers(anchor),
    listReviews(isReviewOf(anchor), PUSH_LIMIT),
    db.select({ total: count() }).from(reviewTable).where(isReviewOf(anchor)).then(only),
  ])
  const ids = pushes.map((push) => push.id)
  const [findings, kept, suppressed] = await Promise.all([
    db
      .select()
      .from(findingTable)
      .where(inArray(findingTable.reviewId, ids))
      .orderBy(asc(findingTable.file), asc(findingTable.line)),
    db
      .select({ id: reviewTable.id, answered: reviewTable.answered })
      .from(reviewTable)
      .where(inArray(reviewTable.id, ids)),
    dismissalsIn(`${anchor.owner}/${anchor.repo}`),
  ])
  const answered = answeredOn(kept, findings)
  const refsOf = dismissalsOf(suppressed, [...findings, ...answered])
  const onPage = <F extends Finding>(finding: F) => ({ ...finding, dismissedAs: refsOf(finding) })
  return { pull, pushes, findings: findings.map(onPage), answered: answered.map(onPage), total }
}
