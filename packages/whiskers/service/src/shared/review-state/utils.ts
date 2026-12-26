import {
  type AnsweredFinding,
  type Finding,
  pullRequestTable,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db, type Transaction } from '@code-whiskers/whiskers-repository'
import { and, eq, isNull, ne, notExists, or, type SQL, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import { REVIEW_STATE_LOCK } from './constants'
import type { ReviewedPull } from './types'

/**
 * A push, its review and its pull request change together, in several statements. One such change
 * at a time, across every container, and each of them sees the one before.
 */
export async function lockReviewState(tx: Transaction): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(${REVIEW_STATE_LOCK})`)
}

export function only<T>(rows: T[]): T {
  const [row] = rows
  if (row === undefined) throw new Error('the database returned no row')
  return row
}

/** By GitHub's id, which rows from before it was kept do not have: there the name has to do. */
export const isSameRepository = (id: PgColumn, other: PgColumn): SQL | undefined =>
  or(isNull(id), isNull(other), eq(id, other))

/** Another repository's too, if that one has the name now. */
export const isPullRequestNamedLikeReview = and(
  eq(pullRequestTable.owner, reviewTable.owner),
  eq(pullRequestTable.repo, reviewTable.repo),
  eq(pullRequestTable.number, reviewTable.prNumber),
)

/**
 * A new repository can have the name of one that was renamed or deleted, and its pull requests count
 * from 1 again. What was said about the first one's is no part of their history.
 */
export const isNameStillItsOwn = notExists(
  db
    .select({ id: pullRequestTable.id })
    .from(pullRequestTable)
    .where(
      and(
        isPullRequestNamedLikeReview,
        ne(pullRequestTable.repositoryId, reviewTable.repositoryId),
      ),
    ),
)

export const isReviewOf = ({
  owner,
  repo,
  prNumber,
  repositoryId,
}: ReviewedPull): SQL | undefined =>
  and(
    eq(reviewTable.owner, owner),
    eq(reviewTable.repo, repo),
    eq(reviewTable.prNumber, prNumber),
    repositoryId
      ? or(isNull(reviewTable.repositoryId), eq(reviewTable.repositoryId, repositoryId))
      : isNameStillItsOwn,
  )

/**
 * A review that says something about every commit of its pull request: it was finished, and holds
 * what people had decided by then, or it was to read the whole diff, and no verdict from before
 * that counts. An unfinished review has its scope from whoever asked for it.
 */
export const isWordOnEveryCommit = or(
  eq(reviewTable.status, 'completed'),
  eq(reviewTable.diffScope, 'full'),
)

export const isPullRequest = ({ owner, repo, prNumber }: ReviewedPull): SQL | undefined =>
  and(
    eq(pullRequestTable.owner, owner),
    eq(pullRequestTable.repo, repo),
    eq(pullRequestTable.number, prNumber),
  )

/** Joins a review to its pull request. */
export const isPullRequestOfReview = and(
  isPullRequestNamedLikeReview,
  isSameRepository(pullRequestTable.repositoryId, reviewTable.repositoryId),
)

/** Whether a row is about a repository that only had the same name at another time. */
export const isOfAnother = (
  { repositoryId }: Pick<Review, 'repositoryId'>,
  id: number | null | undefined,
): boolean => !!repositoryId && !!id && repositoryId !== id

export const isSamePull = (a: ReviewedPull, b: ReviewedPull): boolean =>
  a.prNumber === b.prNumber && a.repo === b.repo && a.owner === b.owner

/** Reviews from before it was kept name no base branch, and count as being about any. */
export const isSameBase = (a: string | null | undefined, b: string | null | undefined): boolean =>
  !a || !b || a === b

/**
 * When the process that runs a review last touched it. A review from before heartbeats counts from
 * its start.
 */
const lastSignOfLife = sql`coalesce(${reviewTable.heartbeatAt}, ${reviewTable.createdAt})`

// As text: these columns hold UTC, while a bare Date is bound in the machine's own time zone.
export const isQuietSince = (cutoff: Date): SQL =>
  sql`${lastSignOfLife} < ${cutoff.toISOString()}::timestamp`

export const isAliveSince = (cutoff: Date): SQL =>
  sql`${lastSignOfLife} >= ${cutoff.toISOString()}::timestamp`

/**
 * What was answered on reviews since they ended. An older worker puts one back among the open
 * `findings` and leaves it here too: there it counts.
 */
export function answeredOn(
  reviews: Pick<Review, 'id' | 'answered'>[],
  findings: Finding[],
): AnsweredFinding[] {
  const open = new Set(findings.map(({ reviewId, fingerprint }) => `${reviewId} ${fingerprint}`))
  return reviews.flatMap(({ id, answered }) =>
    answered.filter(({ fingerprint }) => !open.has(`${id} ${fingerprint}`)),
  )
}
