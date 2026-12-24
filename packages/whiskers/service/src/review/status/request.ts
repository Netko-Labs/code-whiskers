import { countFailedReviews } from '../../queries'
import type { PrRef } from '../github'
import type { ReviewRequest } from '../types'
import { MAX_FAILED_ATTEMPTS, NOT_NEEDED } from './constants'
import { LIVE_SOURCE, readLoop } from './status'
import type { LoopSource, ReviewStarter } from './types'

/**
 * A coding agent asking for the newest push to be reviewed again. Only an attempt that failed or was
 * dropped earns another one, and not without end; anything else starts by itself.
 */
export async function requestAnotherReview(
  asked: PrRef,
  start: ReviewStarter,
  source: LoopSource = LIVE_SOURCE,
): Promise<ReviewRequest | { error: string }> {
  const { ref, status, attempt } = await readLoop(asked, source)
  if (status.state !== 'failed') return { error: NOT_NEEDED[status.state] }
  const failed = attempt
    ? await countFailedReviews(ref.owner, ref.repo, ref.prNumber, attempt.headSha)
    : 0
  if (failed >= MAX_FAILED_ATTEMPTS) {
    return {
      error: `This push failed ${failed} times (${status.error}); a person has to look at why`,
    }
  }
  return await start(ref)
}
