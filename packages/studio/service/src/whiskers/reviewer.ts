import {
  type WhiskersReviewer,
  WhiskersReviewerSchema,
  type WhiskersReviewerTest,
  WhiskersReviewerTestSchema,
} from '@code-whiskers/studio-domain'
import { askWhiskers } from './ask'
import { REVIEWER_TEST_TIMEOUT_MS } from './constants'

export const reviewerInWhiskers = (): Promise<WhiskersReviewer | null> =>
  askWhiskers(WhiskersReviewerSchema, '/internal/reviewer')

/** An agentic provider may read for a while before it answers, hence the longer wait. */
export const testReviewerInWhiskers = (): Promise<WhiskersReviewerTest | null> =>
  askWhiskers(WhiskersReviewerTestSchema, '/internal/reviewer/test', {
    method: 'POST',
    timeoutMs: REVIEWER_TEST_TIMEOUT_MS,
  })
