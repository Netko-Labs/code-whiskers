import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, between, eq } from 'drizzle-orm'

/** Reviews that ended between these moments without anybody reading their push. */
export const getDroppedReviews = (from: Date, until: Date): Promise<Review[]> =>
  db
    .select()
    .from(reviewTable)
    .where(and(eq(reviewTable.status, 'superseded'), between(reviewTable.completedAt, from, until)))
