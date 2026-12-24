import type { Review } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import type { CheckCompletion } from '../types'

export type PostponedCompletion = {
  ref: PrRef
  review: Review
  done: CheckCompletion
}
