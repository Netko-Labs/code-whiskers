import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import type { LoopHistory } from '../../queries'
import { withoutCoverage } from '../coverage'

/** The rounds that had ended by `until`, for a review that started then. */
export function historyUntil({ reviews, findings }: LoopHistory, until: Date): LoopHistory {
  const earlier = reviews.filter((review) => review.createdAt < until)
  const ids = new Set(earlier.map(({ id }) => id))
  return { reviews: earlier, findings: findings.filter((row) => ids.has(row.reviewId)) }
}

/** When the round of a review began, which may be with an earlier review. */
export function roundBeganAt({ reviews }: LoopHistory, { round, createdAt }: Review): Date {
  return reviews.find((review) => review.round === round)?.createdAt ?? createdAt
}

/**
 * Whether a review goes on with the round of an earlier one: its push brought nothing of the
 * author's, so what was read of it, if anything, is what the base branch changed as well.
 */
export function isPassedOn(reviews: Review[], { id, round, deltaFrom }: Review): boolean {
  if (!round || !deltaFrom) return false
  return reviews.find((review) => review.round === round)?.id !== id
}

/** What such a verdict rests on, as its summary says it. Docs that nobody read say nothing of that. */
export function restsOn(reviews: Review[], review: Review): string | null {
  if (review.diffScope === 'docs' || !isPassedOn(reviews, review)) return null
  return withoutCoverage(review.summary ?? '') || null
}

export function rowsOf({ findings }: LoopHistory, reviewId: string | undefined): Finding[] {
  return findings.filter((row) => row.reviewId === reviewId)
}

/** Every stored finding, the latest round's first: one that stayed open has a row for each. */
export function rowsNewestFirst(history: LoopHistory): Finding[] {
  return history.reviews.toReversed().flatMap(({ id }) => rowsOf(history, id))
}

/**
 * What the last round before `round` left behind, to tell by it whether the loop stands still.
 * Nothing if some of that was settled in between and came back, though it may be in the same round:
 * then two pushes did not leave it standing. Several reviews can share a number.
 */
export function rowsBeforeRound(history: LoopHistory, round: number): Finding[] {
  const before = history.reviews.findLast((review) => (review.round ?? 0) < round)
  const rows = rowsOf(history, before?.id)
  const settled = new Set(
    history.reviews
      .filter((review) => (review.round ?? 0) >= round - 2)
      .flatMap((review) => [...review.fixedSinceLastRound, ...review.withdrawnSinceLastRound]),
  )
  return rows.some(({ fingerprint }) => settled.has(fingerprint ?? '')) ? [] : rows
}
