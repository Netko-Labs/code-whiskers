import { findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc, eq } from 'drizzle-orm'
import { answeredOn } from '../../shared/review-state'
import { isUuid } from '../shared/ids'
import type { StoredReview } from './types'

export const getReview = async (id: string): Promise<StoredReview | undefined> => {
  if (!isUuid(id)) return undefined
  const review = await db
    .select()
    .from(reviewTable)
    .where(eq(reviewTable.id, id))
    .then(([r]) => r)
  if (!review) return undefined
  const findings = await db
    .select()
    .from(findingTable)
    .where(eq(findingTable.reviewId, id))
    .orderBy(asc(findingTable.file), asc(findingTable.line))
  return { review, findings, answered: answeredOn([review], findings) }
}
