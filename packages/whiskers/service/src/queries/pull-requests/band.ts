import {
  ACTIVE_REVIEW_STATUSES,
  type LoopVerdict,
  PULL_REQUEST_BANDS,
  type PullRequestBand,
  pullRequestTable,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, inArray, isNull, or, type SQL, sql } from 'drizzle-orm'
import { isPullRequestOfReview } from '../../shared/review-state'

/** Reviews from before the loop have only the verdict GitHub was given. */
export const verdictOfReview = sql<LoopVerdict>`coalesce(${reviewTable.loopVerdict}, case when ${reviewTable.verdict} = 'approve' then 'mergeable' else 'needs_changes' end)`

const rankOf = (band: PullRequestBand): SQL => sql.raw(String(PULL_REQUEST_BANDS.indexOf(band)))

const isUnderWay = inArray(reviewTable.status, [...ACTIVE_REVIEW_STATUSES])
const isOfHead = or(
  isNull(pullRequestTable.headSha),
  eq(reviewTable.headSha, pullRequestTable.headSha),
)
/** The rule of `isSameBase`, told by the database. */
const isOfBase = or(
  isNull(reviewTable.baseRef),
  isNull(pullRequestTable.baseRef),
  eq(reviewTable.baseRef, pullRequestTable.baseRef),
)

/**
 * Joined beside a pull request: the review that says where it stands, with the rank of its band.
 * That is the last one that is under way, has a verdict or is of the newest commit. One with a
 * verdict on an earlier commit says nothing about the push since, nor does one against another base
 * branch: that was another change. A review that was dropped while its commit is still the newest
 * leaves that commit unread, and a draft is not up for merging.
 */
export const standing = db
  .select({
    rank: sql<number>`case
      when ${isUnderWay} then ${rankOf('in_loop')}
      when not ${isOfHead} then ${rankOf('unread')}
      when ${reviewTable.status} = 'failed' then ${rankOf('needs_you')}
      when ${reviewTable.status} = 'superseded' or not ${isOfBase} then ${rankOf('unread')}
      when ${verdictOfReview} in ('blocked', 'needs_human') then ${rankOf('needs_you')}
      when ${verdictOfReview} = 'mergeable' and not ${pullRequestTable.isDraft} then ${rankOf('ready')}
      else ${rankOf('in_loop')}
    end`.as('rank'),
  })
  .from(reviewTable)
  .where(and(isPullRequestOfReview, or(isUnderWay, isOfHead, eq(reviewTable.status, 'completed'))))
  .orderBy(desc(reviewTable.createdAt))
  .limit(1)
  .as('standing')

export const bandRank = sql<number>`coalesce(${standing.rank}, ${rankOf('unread')})`

export const bandOf = (rank: number | null): PullRequestBand =>
  PULL_REQUEST_BANDS[rank ?? PULL_REQUEST_BANDS.length] ?? 'unread'
