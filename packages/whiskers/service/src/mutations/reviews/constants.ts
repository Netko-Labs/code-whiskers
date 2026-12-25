import { INTERRUPTED_PREFIX } from '@code-whiskers/whiskers-domain'
import type { StoredRound } from './types'

/** A review that ends without a verdict keeps nothing of a round it had stored and never told. */
export const NO_ROUND: Omit<StoredRound, 'round' | 'summary' | 'model'> = {
  loopVerdict: null,
  fixedSinceLastRound: [],
  withdrawnSinceLastRound: [],
  answered: [],
  unreadFiles: [],
  remarks: [],
  memoryApplied: [],
  memorySkipped: [],
  deltaFrom: null,
  readChange: null,
}

/** What a review that ends without a verdict says of itself, in the console and in its check. */
export const CLOSED_SUMMARY = 'The pull request was closed before this push was reviewed.'
export const PUSHED_OVER_SUMMARY = 'A newer push arrived before this one was reviewed.'
export const ASKED_AGAIN_SUMMARY = 'A newer review of the same push took over.'
/** `isLeftByPause` knows a review by this text, also one from an earlier release. */
export const PAUSED_SUMMARY =
  'Reviews were paused for this repository when this one was due. The push stays unreviewed after they are resumed, until somebody asks for a review or pushes again.'
export const INTERRUPTED_SUMMARY = `${INTERRUPTED_PREFIX}: the worker restarted before this review was done, and the push was queued again.`
export const INTERRUPTED_LATE_SUMMARY = `${INTERRUPTED_PREFIX}: the worker restarted before this review was done, and by then there was a newer push or the pull request had closed.`
