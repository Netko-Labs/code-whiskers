import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'

/** As of now: another worker may have taken a review for lost and closed it. */
export const getReviewStatus = async (id: string): Promise<Review['status'] | undefined> => {
  const [review] = await db
    .select({ status: reviewTable.status })
    .from(reviewTable)
    .where(eq(reviewTable.id, id))
  return review?.status
}
