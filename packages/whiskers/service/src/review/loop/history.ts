import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import type { LoopHistory } from '../../queries'

/** The rounds that had ended by `until`, for a review that started then. */
export function historyUntil({ reviews, findings }: LoopHistory, until: Date): LoopHistory {
  const earlier = reviews.filter((review) => review.createdAt < until)
  const ids = new Set(earlier.map(({ id }) => id))
  return { reviews: earlier, findings: findings.filter((row) => ids.has(row.reviewId)) }
}

/** When the round of a review began: a push that read nothing shares the number of the one before. */
export function roundBeganAt({ reviews }: LoopHistory, { round, createdAt }: Review): Date {
  return reviews.find((review) => review.round === round)?.createdAt ?? createdAt
}

export function rowsOf({ findings }: LoopHistory, reviewId: string | undefined): Finding[] {
  return findings.filter((row) => row.reviewId === reviewId)
}

/** Every stored finding, the latest round's first: one that stayed open has a row for each. */
export function rowsNewestFirst(history: LoopHistory): Finding[] {
  return history.reviews.toReversed().flatMap(({ id }) => rowsOf(history, id))
}

/** What the last round before `round` left behind; a push that read nothing shares its number. */
export function rowsBeforeRound(history: LoopHistory, round: number): Finding[] {
  const before = history.reviews.findLast((review) => (review.round ?? 0) < round)
  return rowsOf(history, before?.id)
}
