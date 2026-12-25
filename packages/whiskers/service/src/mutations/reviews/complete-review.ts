import { ACTIVE_REVIEW_STATUSES, type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray } from 'drizzle-orm'
import { announce } from '../../realtime'
import { NO_ROUND } from './constants'
import type { ReviewUsage, StoredRound } from './types'

/** Undefined when the review was closed meanwhile: another worker had taken it for lost. */
export const completeReview = async (
  id: string,
  data: Pick<Review, 'status' | 'verdict' | 'summary'> &
    Partial<StoredRound & Pick<Review, 'model' | 'diffScope'>> &
    ReviewUsage,
): Promise<Review | undefined> => {
  const review = await db
    .update(reviewTable)
    .set({ ...(data.status === 'failed' && NO_ROUND), ...data, completedAt: new Date() })
    .where(and(eq(reviewTable.id, id), inArray(reviewTable.status, ACTIVE_REVIEW_STATUSES)))
    .returning()
    .then(([r]) => r)
  announce('reviews')
  return review
}
