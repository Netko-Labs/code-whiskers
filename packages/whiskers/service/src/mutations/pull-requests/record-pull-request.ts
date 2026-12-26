import { type PullRequest, pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { announce } from '../../realtime'
import {
  isOfAnother,
  isPullRequest,
  lockReviewState,
  only,
  type RepositoryName,
} from '../../shared/review-state'
import { replaceReviews } from '../reviews'
import { followRepository, underCurrentName } from './follow-repository'
import type { PullRequestFacts, RecordedPullRequest } from './types'

const SHOWN_IN_CONSOLE = [
  'state',
  'isDraft',
  'title',
  'headSha',
  'baseRef',
  'stackNumber',
  'stackPosition',
] as const

/**
 * GitHub dates in whole seconds: when a webhook contradicts a row that has the same date, either may
 * be the later word. Only an answer as of now settles it.
 */
export const isUndecided = (row: PullRequest, facts: PullRequestFacts): boolean =>
  row.updatedAt.getTime() === facts.updatedAt.getTime() &&
  (row.headSha !== facts.headSha ||
    row.state !== facts.state ||
    row.baseRef !== facts.baseRef ||
    row.stackNumber !== facts.stackNumber)

/**
 * Keeps GitHub's latest word on a pull request and returns the row as it now stands. Webhooks come
 * late, twice and out of order, so one that may be older than the stored word changes nothing.
 * `askedAs` is the name GitHub was asked under, if it was: an answer is as of now, and after a
 * rename it is about the new name.
 */
export const recordPullRequest = async (
  told: PullRequestFacts,
  askedAs?: RepositoryName,
): Promise<RecordedPullRequest> => {
  const { isNews, ...recorded } = await db.transaction(async (tx) => {
    await lockReviewState(tx)
    const facts = askedAs ? told : await underCurrentName(tx, told)
    await followRepository(tx, facts, askedAs ?? facts)
    const [row] = await tx
      .select()
      .from(pullRequestTable)
      .where(isPullRequest({ ...facts, prNumber: facts.number }))
    const isLate = row && (row.updatedAt > facts.updatedAt || (!askedAs && isUndecided(row, facts)))
    if (row?.syncedAt && isLate) {
      return {
        pull: row,
        isNewBase: false,
        isNewStack: false,
        replacement: null,
        leftHead: null,
        isNews: false,
      }
    }
    // One of another repository, which had the name before, says nothing of this one.
    const known = row && isOfAnother(row, facts.repositoryId) ? undefined : row
    const isNewStack =
      known !== undefined &&
      facts.state === 'open' &&
      facts.stackNumber !== null &&
      facts.stackNumber !== known.stackNumber
    const values = {
      ...facts,
      installationId: facts.installationId ?? known?.installationId ?? null,
      syncedAt: new Date(),
      ...(isNewStack && { stackDueAt: new Date() }),
    }
    const pull = only(
      row
        ? await tx
            .update(pullRequestTable)
            .set(values)
            .where(eq(pullRequestTable.id, row.id))
            .returning()
        : await tx.insert(pullRequestTable).values(values).returning(),
    )
    const isNewBase = (known?.baseRef ?? pull.baseRef) !== pull.baseRef
    const isLeaving =
      known?.state === 'open' && (pull.state !== 'open' || pull.headSha !== known.headSha)
    return {
      pull,
      isNewBase,
      isNewStack,
      replacement: isNewBase ? await replaceReviews(tx, pull) : null,
      leftHead: isLeaving ? known.headSha : null,
      isNews: !known || SHOWN_IN_CONSOLE.some((field) => known[field] !== pull[field]),
    }
  })
  if (isNews) announce('reviews')
  return recorded
}
