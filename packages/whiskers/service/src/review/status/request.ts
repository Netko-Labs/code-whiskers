import type { PrRef } from '../github'
import type { ReviewRequest } from '../types'
import { anotherReviewOf } from './another'
import { LIVE_SOURCE, readLoop } from './status'
import type { LoopSource, ReviewStarter } from './types'

/** A coding agent asking for the newest push to be reviewed again. */
export async function requestAnotherReview(
  asked: PrRef,
  start: ReviewStarter,
  source: LoopSource = LIVE_SOURCE,
): Promise<ReviewRequest | { error: string }> {
  const reading = await readLoop(asked, source)
  const another = await anotherReviewOf(reading, source)
  return 'error' in another ? another : await start(reading.ref, another.scope)
}
