import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { announce } from '../../realtime'
import { only } from '../../shared/review-state'

/** What is only known once a review starts: GitHub's current word on the push, its round and model. */
export const describeReview = async (
  id: string,
  data: Pick<
    Review,
    'headRef' | 'baseRef' | 'title' | 'author' | 'additions' | 'deletions' | 'round' | 'model'
  >,
): Promise<Review> => {
  const review = await db
    .update(reviewTable)
    .set(data)
    .where(eq(reviewTable.id, id))
    .returning()
    .then(only)
  announce('reviews')
  return review
}
