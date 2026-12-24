import { type Review, type ReviewInsert, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'

/** A review as some worker left it, in the table without ever having been queued. */
export async function insertReview(row: ReviewInsert): Promise<Review> {
  const [review] = await db.insert(reviewTable).values(row).returning()
  if (!review) throw new Error('review not stored')
  return review
}
