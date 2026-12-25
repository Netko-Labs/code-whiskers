import type { Review } from '@code-whiskers/whiskers-domain'
import { supersedeOutdatedReview, supersedePausedReview } from '../../mutations'
import { getReviewStatus } from '../../queries'
import { publishMergeBrief } from '../brief-publish'
import type { RepositorySettings } from '../types'
import { repositorySettings } from '../watching'
import { admitPush } from './admission'
import { isShuttingDown } from './flights'
import { askGithub } from './pull-request'
import type { Flight, PullRequestNews } from './types'
import { refOfPull, usageOf } from './utils'

/**
 * Thrown out of a review with nothing left to review; not a failure. `closed` is its row, which
 * this process closed. Null when the row is not ours to touch: another worker has it, or the next
 * one will take it because this one is stopping.
 */
export class ReviewStopped extends Error {
  constructor(readonly closed: Review | null) {
    super(closed?.summary ?? 'another worker has this review')
    this.name = 'ReviewStopped'
  }
}

/** Ends the review here if what the database knows leaves it without a point. */
export async function stopIfOutdated({ review, tokens }: Flight): Promise<void> {
  if (isShuttingDown()) throw new ReviewStopped(null)
  const closed = await supersedeOutdatedReview(review.id, usageOf(tokens))
  if (closed) throw new ReviewStopped(closed)
  if ((await getReviewStatus(review.id)) !== 'running') throw new ReviewStopped(null)
}

/** The same with GitHub's word as of now, which can be ahead of its webhooks. */
export async function lookAgain(flight: Flight): Promise<PullRequestNews> {
  const news = await askGithub(flight.ref)
  flight.ref = refOfPull(news.pull)
  // Its own webhook may still come, or may be lost; either way what is new gets its review.
  if (news.isNewBase || news.pull.headSha !== flight.review.headSha) await admitPush(news)
  await stopIfOutdated(flight)
  return news
}

/** Ends the review here if somebody has paused the repository; otherwise says how it is set up. */
export async function stopIfPaused({ ref, review, tokens }: Flight): Promise<RepositorySettings> {
  const settings = await repositorySettings(`${ref.owner}/${ref.repo}`)
  if (settings.isWatched) return settings
  const closed = await supersedePausedReview(review.id, usageOf(tokens))
  // It may have been the second review of its commit, and then the first verdict ends here too.
  if (closed) await publishMergeBrief(ref)
  throw new ReviewStopped(closed)
}

/** Before money is spent and before anything is posted. GitHub not answering stops nothing. */
export async function checkpoint(flight: Flight, next: 'model' | 'post'): Promise<void> {
  try {
    await lookAgain(flight)
  } catch (error) {
    if (error instanceof ReviewStopped) throw error
    await stopIfOutdated(flight)
  }
  await stopIfPaused(flight)
  // Nothing is waited for in between: a signal finds this review either stopped or posting.
  if (isShuttingDown()) throw new ReviewStopped(null)
  flight.isPosting = next === 'post'
}

/**
 * Waits for the next attempt while there is still something to review. It looks before it waits: a
 * push during the attempt that failed woke nobody.
 */
export async function waitForRetry(flight: Flight, delayMs: number): Promise<void> {
  const until = Date.now() + delayMs
  for (let left = delayMs; left > 0; left = until - Date.now()) {
    const woken = Promise.withResolvers<void>()
    flight.wake = woken.resolve
    await stopIfOutdated(flight).catch((error: unknown) => {
      // A database that is away for a moment must not use up the next attempt too.
      if (error instanceof ReviewStopped) throw error
    })
    const timer = setTimeout(woken.resolve, left)
    await woken.promise
    clearTimeout(timer)
  }
}
