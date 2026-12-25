import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { releaseReview } from '../../mutations'
import { isBusy, tellCutOff } from '../../shared/busy'
import { inTime } from '../in-time'
import {
  CUT_OFF_PATIENCE_MS,
  FIRST_RECONCILE_DELAY_MS,
  FIRST_REDELIVERY_DELAY_MS,
  HEARTBEAT_INTERVAL_MS,
  LOST_AFTER_MS,
  POSTING_PATIENCE_MS,
  RECONCILE_INTERVAL_MS,
  REDELIVERY_INTERVAL_MS,
  SWEEP_INTERVAL_MS,
} from './constants'
import { redeliverLostWebhooks } from './deliveries'
import { closeLeftOpen } from './failure'
import { acceptReviews, ownFlights, refuseReviews } from './flights'
import { serveQueue } from './queue'
import { reconcilePullRequests } from './reconcile'
import { beat, sweepReviews } from './sweep'
import type { Flight, LoopTiming } from './types'
import { messageOf, usageOf } from './utils'

const logger = createLogger('whiskers-review')
let stopLoops: (() => void)[] = []

/** Runs `run` over and over, each time after the last one is done. Returns what ends it. */
function repeat(
  task: string,
  run: () => Promise<void>,
  { firstAfterMs, everyMs }: LoopTiming,
): () => void {
  let isStopped = false
  let isFailing = false
  let timer = setTimeout(tick, firstAfterMs)
  async function tick(): Promise<void> {
    try {
      await run()
      isFailing = false
    } catch (error) {
      // The database closes under the last pass of a process that stops.
      if (isStopped) return
      logger.warn({ task, err: messageOf(error) }, 'a pass failed; the next one tries again')
      // An outage is one problem, however many passes it lasts.
      if (!isFailing) reportError(error, { tags: { task } })
      isFailing = true
    }
    if (!isStopped) timer = setTimeout(tick, everyMs)
  }
  return () => {
    isStopped = true
    clearTimeout(timer)
  }
}

/** The background work that keeps reviews alive, finished, and about pushes that still count. */
export function startReviewLoops(): void {
  acceptReviews()
  stopLoops = [
    // On its own: a slow answer from GitHub must not make this process look dead.
    repeat('review-heartbeat', beat, {
      firstAfterMs: HEARTBEAT_INTERVAL_MS,
      everyMs: HEARTBEAT_INTERVAL_MS,
    }),
    repeat('review-sweep', sweepReviews, { firstAfterMs: 0, everyMs: SWEEP_INTERVAL_MS }),
    repeat('pull-request-state', reconcilePullRequests, {
      firstAfterMs: FIRST_RECONCILE_DELAY_MS,
      everyMs: RECONCILE_INTERVAL_MS,
    }),
    repeat('left-open-checks', closeLeftOpen, {
      firstAfterMs: FIRST_RECONCILE_DELAY_MS,
      everyMs: RECONCILE_INTERVAL_MS,
    }),
    repeat('lost-webhooks', redeliverLostWebhooks, {
      firstAfterMs: FIRST_REDELIVERY_DELAY_MS,
      everyMs: REDELIVERY_INTERVAL_MS,
    }),
  ]
}

/**
 * Dates their heartbeats back, so the next worker does not wait minutes to take them over. A round
 * this one was given to tell goes on with its verdict: stopping is not breaking on it.
 */
async function handOver(flights: Flight[]): Promise<void> {
  const quietSince = new Date(Date.now() - LOST_AFTER_MS)
  await Promise.all(
    flights.map(({ review, tokens }) => {
      const loopVerdict = review.loopVerdict ?? undefined
      return releaseReview(review.id, { ...usageOf(tokens), loopVerdict }, quietSince)
    }),
  )
}

const isTellingGithub = (): boolean => isBusy() || ownFlights().some(({ isPosting }) => isPosting)

async function untilTold(): Promise<void> {
  const deadline = Date.now() + POSTING_PATIENCE_MS
  while (isTellingGithub() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

/**
 * Before the process ends: no new reviews, and those under way are handed over at once. Waiting
 * for a model could take minutes the container does not get. Only what is already on its way to
 * GitHub gets to finish: a verdict people wait for, and what no other worker would send, like an
 * answer, or not for minutes, like the end of a dropped push's check.
 */
export async function stopReviews(): Promise<void> {
  for (const stop of stopLoops) stop()
  const underWay = ownFlights()
  refuseReviews()
  // A claim that had begun when the signal came still ends with a review of ours.
  await serveQueue()
  const flights = [...new Set([...underWay, ...ownFlights()])]
  const posting = flights.filter(({ isPosting }) => isPosting)
  if (flights.length > 0) {
    logger.info({ count: flights.length, posting: posting.length }, 'stopping during reviews')
  }
  await handOver(flights.filter(({ isPosting }) => !isPosting))
  await untilTold()
  await handOver(posting)
  await inTime(tellCutOff(), CUT_OFF_PATIENCE_MS).catch(() => undefined)
}
