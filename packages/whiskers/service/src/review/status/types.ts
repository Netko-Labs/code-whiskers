import type { LoopStatus, Review, ReviewContract } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import type { RequestScope, ReviewRequest } from '../types'

/** The newest commit of a pull request, and whether it can still be merged. */
export type NewestPush = {
  sha: string
  isOpen: boolean
}

/** What the database cannot say about a pull request. */
export type LoopSource = {
  /** GitHub's word, given after `since`; null when it does not answer. */
  pushOf: (ref: PrRef, since?: Date) => Promise<NewestPush | null>
  isWatched: (ref: PrRef) => Promise<boolean>
}

/**
 * A status with what it was read from: the names as GitHub spells them, the newest review, and what
 * the last finished one says.
 */
export type LoopReading = {
  ref: PrRef
  status: Omit<LoopStatus, 'mayAskAgain'>
  attempt: Review | null
  contract: ReviewContract | undefined
}

export type ReviewStarter = (ref: PrRef, scope?: RequestScope) => Promise<ReviewRequest>
