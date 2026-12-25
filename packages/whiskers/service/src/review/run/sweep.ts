import { createLogger } from '@code-whiskers/logger'
import { INTERRUPTED_PREFIX, type Review } from '@code-whiskers/whiskers-domain'
import { claimLostReviews, restartReview, takeStoredRound, touchReviews } from '../../mutations'
import { getReview } from '../../queries'
import { retryCheckRuns } from '../check-run'
import { LOST_AFTER_MS, MAX_RESTARTS } from './constants'
import { closeUnreviewed, failReview } from './failure'
import { isShuttingDown, ownReviewIds } from './flights'
import { fly, serveQueue } from './queue'
import { isWeighed, messageOf, refOf } from './utils'

const logger = createLogger('whiskers-review')

/** Tells every container that this one still works on its reviews, and that the queue is served. */
export async function beat(): Promise<void> {
  if (!isShuttingDown()) await touchReviews(ownReviewIds())
}

async function recover(lost: Review): Promise<void> {
  if (isWeighed(lost)) {
    await takeStoredRound(lost.id)
    void fly(lost)
    return
  }
  const outcome = await restartReview(lost, MAX_RESTARTS)
  logger.warn(
    { ...refOf(lost), headSha: lost.headSha, reviewId: lost.id, outcome },
    'a review lost its worker',
  )
  if (outcome === 'outdated') {
    const closed = await getReview(lost.id)
    // GitHub may take minutes to answer, and the other lost reviews are not to wait for that.
    if (closed) void closeUnreviewed(closed.review)
  }
  if (outcome === 'exhausted') {
    const times = MAX_RESTARTS + 1
    await failReview(lost, `${INTERRUPTED_PREFIX}: the worker stopped ${times} times on this push.`)
  }
}

/** Takes over the reviews whose worker is gone, whatever ended it, and serves the queue. */
export async function sweepReviews(): Promise<void> {
  if (isShuttingDown()) return
  const quietSince = new Date(Date.now() - LOST_AFTER_MS)
  for (const lost of await claimLostReviews(quietSince, ownReviewIds())) {
    await recover(lost).catch((error: unknown) => {
      logger.warn({ reviewId: lost.id, err: messageOf(error) }, 'lost review not taken over yet')
    })
  }
  await serveQueue()
  await retryCheckRuns()
}
