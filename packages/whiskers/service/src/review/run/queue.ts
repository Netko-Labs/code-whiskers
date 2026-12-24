import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import type { Review } from '@code-whiskers/whiskers-domain'
import { claimNextReview } from '../../mutations'
import { LOST_AFTER_MS, MAX_CONCURRENT_REVIEWS } from './constants'
import { isShuttingDown, land, takeOff } from './flights'
import { reviewPush } from './review-push'
import { messageOf } from './utils'

const logger = createLogger('whiskers-review')
let turn: Promise<void> = Promise.resolve()

/** Asked whenever a review could start, so a change applies to the very next one. */
const maxConcurrentReviews = (): number => MAX_CONCURRENT_REVIEWS

async function fly(review: Review): Promise<void> {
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
    void serveQueue()
  }
}

async function startWaiting(): Promise<void> {
  while (!isShuttingDown()) {
    const aliveSince = new Date(Date.now() - LOST_AFTER_MS)
    const review = await claimNextReview(maxConcurrentReviews(), aliveSince)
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
