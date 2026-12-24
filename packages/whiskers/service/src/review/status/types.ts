import type { LoopStatus, Review } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import type { ReviewRequest } from '../types'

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

/** A status with what it was read from: the names as GitHub spells them, and the newest review. */
export type LoopReading = {
  ref: PrRef
  status: LoopStatus
  attempt: Review | null
}

export type ReviewStarter = (ref: PrRef) => Promise<ReviewRequest>
