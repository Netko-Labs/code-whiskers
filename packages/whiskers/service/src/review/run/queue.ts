import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import type { Review } from '@code-whiskers/whiskers-domain'
import { maxConcurrentReviews } from '../../limits'
import { claimNextReview } from '../../mutations'
import { tryAgainNow } from '../recompute'
import { LOST_AFTER_MS } from './constants'
import { isShuttingDown, land, takeOff } from './flights'
import { reviewPush } from './review-push'
import { messageOf } from './utils'

const logger = createLogger('whiskers-review')
let turn: Promise<void> = Promise.resolve()

/** Works on a running review that is this process's own from now on. Never throws. */
export async function fly(review: Review): Promise<void> {
  const flight = takeOff(review)
  try {
    await reviewPush(flight)
  } catch (error) {
    // Its row still says running, without a heartbeat from now on: the sweep takes it from there.
    // A process that stops has handed it over, and closes its database under it.
    if (isShuttingDown()) return
    logger.error({ ...flight.ref, reviewId: review.id, err: messageOf(error) }, 'review crashed')
    reportError(error, { tags: { task: 'review', repo: `${review.owner}/${review.repo}` } })
  } finally {
    land(flight)
    tryAgainNow(flight.ref)
    void serveQueue()
  }
}

async function startWaiting(): Promise<void> {
  while (!isShuttingDown()) {
    // Across the instance, however many containers run; one pull request never has two at once.
    const places = await maxConcurrentReviews()
    // Studio can take seconds to answer, and a deploy may have begun meanwhile.
    if (isShuttingDown()) return
    const review = await claimNextReview(places, new Date(Date.now() - LOST_AFTER_MS))
    if (!review) return
    void fly(review)
  }
}

/** Starts waiting reviews until every place is taken. Never throws: the next sweep asks again. */
export function serveQueue(): Promise<void> {
  turn = turn.then(startWaiting).catch((error: unknown) => {
    logger.warn({ err: messageOf(error) }, 'could not look for waiting reviews')
    reportError(error, { tags: { task: 'review-queue' } })
  })
  return turn
}
