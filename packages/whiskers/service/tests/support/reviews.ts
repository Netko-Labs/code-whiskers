import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'

/** A review as some worker left it, in the table without ever having been queued. */
export async function insertReview(row: typeof reviewTable.$inferInsert): Promise<Review> {
  const [review] = await db.insert(reviewTable).values(row).returning()
  if (!review) throw new Error('review not stored')
  return review
}
