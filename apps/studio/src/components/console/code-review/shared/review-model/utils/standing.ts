import {
  pullRequestState,
  type WhiskersFinding,
  type WhiskersPullRequest,
  type WhiskersPullRequestReviews,
  type WhiskersReview,
  type WhiskersSeverityCounts,
} from '@/integrations/whiskers'
import type { LoopStanding } from '../../../../shared/ring-state'
import type { HandoverReason, LoopFacts, LoopReading, PullStanding } from '../types'
import { NONE_OPEN, ROUND_LIMIT } from '../values'
import { findingsAsOf, isBlocking } from './findings'
import { unreadFilesOf } from './format'

const newestFirst = (reviews: WhiskersReview[]): WhiskersReview[] =>
  [...reviews].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

export const isUnderWay = ({ status }: Pick<WhiskersReview, 'status'>): boolean =>
  status === 'pending' || status === 'running'

/** Merged or closed: its rounds are history, and nothing on it waits for anybody. */
export const isOver = ({ standing }: Pick<LoopFacts, 'standing'>): boolean =>
  standing === 'merged' || standing === 'closed'

/**
 * The review that says where a pull request stands, by the rule its band is made with: the newest
 * one under way, with a verdict or of the newest commit.
 */
export function standingReview(
  reviews: WhiskersReview[],
  headSha: string | null,
): WhiskersReview | null {
  return (
    newestFirst(reviews).find(
      (review) =>
        isUnderWay(review) ||
        review.status === 'completed' ||
        headSha === null ||
        review.headSha === headSha,
    ) ?? null
  )
}

/** A verdict against another base branch is about another change. Older reviews name no branch. */
export const isOfOtherBase = ({ baseRef }: WhiskersReview, base: string | null): boolean =>
  !!baseRef && !!base && baseRef !== base

/** A review from before the loop has only the verdict GitHub was given. */
function verdictOf(
  { loopVerdict, verdict }: WhiskersReview,
  open: WhiskersSeverityCounts,
): LoopStanding {
  const stored = loopVerdict ?? (verdict === 'approve' ? 'mergeable' : 'needs_changes')
  // A blocker brought back here is open at once; the worker weighs the round again right after.
  if (stored !== 'mergeable' || open.critical + open.high === 0) return stored
  return open.critical > 0 ? 'blocked' : 'needs_changes'
}

function standingOf(
  { state, headSha, baseRef, band }: PullStanding,
  review: WhiskersReview | null,
  open: WhiskersSeverityCounts,
): LoopStanding {
  if (state !== 'open') return state
  if (!review) return 'unread'
  if (review.status === 'pending') return 'queued'
  if (review.status === 'running') return 'reading'
  if (band === 'unread' || (headSha !== null && review.headSha !== headSha)) return 'unread'
  if (review.status === 'failed') return 'failed'
  const isLeftUnread = review.status === 'superseded' || isOfOtherBase(review, baseRef)
  return isLeftUnread ? 'unread' : verdictOf(review, open)
}

function loopFacts({ pull, reviews, open, raised }: LoopReading): LoopFacts {
  const review = standingReview(reviews, pull.headSha)
  const settled = newestFirst(reviews).find(({ status }) => status === 'completed') ?? null
  const toFix = open.critical + open.high
  return {
    standing: standingOf(pull, review, open),
    isDraft: pull.isDraft,
    toFix,
    raised: Math.max(raised, toFix),
    critical: open.critical,
    suggestions: open.medium + open.low,
    head: pull.headSha ?? review?.headSha ?? null,
    base: pull.baseRef,
    review,
    settled,
    round: settled?.round ?? null,
    unread: settled ? unreadFilesOf(settled) : [],
  }
}

/** From one row of the list. A worker that does not count what is open leaves the review's count. */
export function listedFacts(pull: WhiskersPullRequest): LoopFacts {
  const open = pull.open ?? pull.settled?.findingsBySeverity ?? NONE_OPEN
  return loopFacts({
    pull,
    reviews: [pull.latest, pull.settled].filter((review) => review !== null),
    open,
    raised: pull.raised ?? 0,
  })
}

/** From everything the worker has on one pull request. `null` when it was never reviewed. */
export function threadFacts(
  { pull, pushes, findings }: WhiskersPullRequestReviews,
  isDismissed: (finding: WhiskersFinding) => boolean,
): LoopFacts | null {
  const newest = newestFirst(pushes)
  const [latest] = newest
  if (!latest) return null
  const settled = newest.find(({ status }) => status === 'completed')
  const entries = settled ? findingsAsOf(pushes, findings, settled, isDismissed) : []
  const open = { ...NONE_OPEN }
  for (const { status, finding } of entries) if (status === 'open') open[finding.severity] += 1
  return loopFacts({
    pull: pull ?? {
      state: pullRequestState(latest),
      isDraft: latest.pullRequest?.isDraft ?? false,
      headSha: null,
      baseRef: null,
    },
    reviews: pushes,
    open,
    raised: entries.filter(({ finding }) => isBlocking(finding.severity)).length,
  })
}

/** Only `needs_human` has one, and nobody stores it: the worker tells it the same way. */
export function handoverReason({
  toFix,
  round,
}: Pick<LoopFacts, 'toFix' | 'round'>): HandoverReason {
  if (toFix === 0) return 'unread'
  return (round ?? 0) >= ROUND_LIMIT ? 'round_limit' : 'stalled'
}
