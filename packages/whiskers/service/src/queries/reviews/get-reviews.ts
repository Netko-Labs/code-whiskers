import type { ReviewListItem } from '@code-whiskers/whiskers-domain'
import { listReviews } from './list-reviews'

/**
 * Every push is a review, so a busy month outgrows 100 quickly; the console keeps one per PR. It
 * knows this number too, to say when its lists may not be complete.
 */
const REVIEW_LIST_LIMIT = 500

export const getReviews = (): Promise<ReviewListItem[]> => listReviews(undefined, REVIEW_LIST_LIMIT)
