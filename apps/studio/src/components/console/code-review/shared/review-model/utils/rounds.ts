import type { WhiskersFinding, WhiskersReview } from '@/integrations/whiskers'
import type { RoundLine } from '../types'
import { newFindingCount } from './findings'

/** Dropped for a later review of the same commit, which speaks for both: that commit is read. */
const isReplaced = ({ status, headSha }: WhiskersReview, later: WhiskersReview[]): boolean =>
  status === 'superseded' && later.some((review) => review.headSha === headSha)

/**
 * The reviews of a pull request, newest first. A docs-only pass repeats the round before it and is
 * none of its own; reviews from before rounds had numbers are counted.
 */
export function roundLines(pushes: WhiskersReview[], findings: WhiskersFinding[]): RoundLine[] {
  const oldestFirst = [...pushes]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .filter((review, index, all) => !isReplaced(review, all.slice(index + 1)))
  let counted = 0
  let previous: WhiskersReview | undefined
  const lines = oldestFirst.map((review): RoundLine => {
    const isRead = review.status === 'completed'
    const isRound = isRead && review.diffScope !== 'docs'
    if (isRound) counted = review.round ?? counted + 1
    const line = {
      review,
      round: isRound ? counted : null,
      fixed: isRead ? (review.fixedSinceLastRound?.length ?? 0) : 0,
      withdrawn: isRead ? (review.withdrawnSinceLastRound?.length ?? 0) : 0,
      raised: isRead ? newFindingCount(review, previous, findings) : 0,
    }
    if (isRead) previous = review
    return line
  })
  return lines.reverse()
}
