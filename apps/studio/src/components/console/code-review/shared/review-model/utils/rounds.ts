import type { WhiskersFinding, WhiskersReview } from '@/integrations/whiskers'
import type { RoundLine } from '../types'
import { newFindingCount } from './findings'

/**
 * Every review of a pull request, newest first. A docs-only pass repeats the round before it and is
 * none of its own; reviews from before rounds had numbers are counted.
 */
export function roundLines(pushes: WhiskersReview[], findings: WhiskersFinding[]): RoundLine[] {
  const oldestFirst = [...pushes].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  let counted = 0
  let previous: WhiskersReview | undefined
  const lines = oldestFirst.map((review, index): RoundLine => {
    const isRead = review.status === 'completed'
    const isRound = isRead && review.diffScope !== 'docs'
    if (isRound) counted = review.round ?? counted + 1
    const line = {
      review,
      round: isRound ? counted : null,
      fixed: isRead ? (review.fixedSinceLastRound?.length ?? 0) : 0,
      withdrawn: isRead ? (review.withdrawnSinceLastRound?.length ?? 0) : 0,
      raised: isRead ? newFindingCount(review, previous, findings) : 0,
      isNewest: index === oldestFirst.length - 1,
    }
    if (isRead) previous = review
    return line
  })
  return lines.reverse()
}
