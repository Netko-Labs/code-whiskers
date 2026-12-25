import type { Review } from '@code-whiskers/whiskers-domain'
import { coverageOf } from './coverage'
import { uncheckedReasons } from './recheck'
import type { ReviewReport } from './render'
import type { ReviewedFinding } from './types'

/** What a stored review said, with the findings that are open of it now. */
export function storedReport(
  review: Review,
  verdict: ReviewReport['review']['verdict'],
  findings: ReviewedFinding[],
): ReviewReport {
  return {
    review: { verdict, summary: review.summary ?? '', findings },
    model: review.model ?? 'no model',
    coverage: coverageOf(review),
    skippedNotes: review.memorySkipped,
    remarks: review.remarks,
    unchecked: uncheckedReasons(findings),
  }
}
