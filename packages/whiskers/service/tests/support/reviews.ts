import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getReview, type ReviewWithFindings } from '../../src/queries'

/** A review as some worker left it, in the table without ever having been queued. */
export async function insertReview(row: typeof reviewTable.$inferInsert): Promise<Review> {
  const [review] = await db.insert(reviewTable).values(row).returning()
  if (!review) throw new Error('review not stored')
  return review
}

/** A review with its findings, as the database has it now. */
export async function storedReview(id: string): Promise<ReviewWithFindings> {
  const stored = await getReview(id)
  if (!stored) throw new Error('review not stored')
  return stored
}
