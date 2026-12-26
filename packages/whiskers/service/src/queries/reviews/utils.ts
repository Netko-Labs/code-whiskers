import { pullRequestTable, type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { and, eq, lt, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import { isNameStillItsOwn, isReviewOf, type ReviewedPull } from '../../shared/review-state'

/** GitHub ignores case in names and an agent types them as it likes; rows keep GitHub's spelling. */
const isNamed = (column: PgColumn, name: string) => eq(sql`lower(${column})`, name.toLowerCase())

export const isReviewNamed = ({ owner, repo, prNumber }: ReviewedPull) =>
  and(
    isNamed(reviewTable.owner, owner),
    isNamed(reviewTable.repo, repo),
    eq(reviewTable.prNumber, prNumber),
    isNameStillItsOwn,
  )

export const isPullNamed = ({ owner, repo, prNumber }: ReviewedPull) =>
  and(
    isNamed(pullRequestTable.owner, owner),
    isNamed(pullRequestTable.repo, repo),
    eq(pullRequestTable.number, prNumber),
  )

export const isCompletedBefore = (pull: ReviewedPull, before: Date) =>
  and(isReviewOf(pull), eq(reviewTable.status, 'completed'), lt(reviewTable.createdAt, before))

/** Rows hold whole shas, agents send the first letters of one. */
export const isCommit = (column: PgColumn, sha: string) =>
  sql<boolean>`starts_with(${column}, ${sha.toLowerCase()})`

export const isReviewOfCommit = ({ headSha }: Review, sha: string): boolean =>
  headSha.startsWith(sha.toLowerCase())
