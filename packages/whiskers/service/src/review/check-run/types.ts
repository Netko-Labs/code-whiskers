import type { Review } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import type { CheckCompletion } from '../types'

/** `isRefused`: GitHub was asked and did not take it, for a reason that passes. */
export type LastWord = {
  ref: PrRef
  review: Review
  done: CheckCompletion
  isRefused: boolean
}
