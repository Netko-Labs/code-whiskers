import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import type { Review } from '@code-whiskers/whiskers-domain'
import {
  type AdmissionOptions,
  admitReview,
  dropOutdatedReviews,
  type ReviewAdmission,
  type ReviewPush,
} from '../../mutations'
import { getPullRequest, getReview } from '../../queries'
import { queueCheckRun } from '../check-run'
import type { PrRef } from '../github'
import { closeUnreviewed } from './failure'
import { wakeReviewsOf } from './flights'
import type { PullRequestNews } from './types'
import { knownPushOf, pushOf, refOf } from './utils'

const logger = createLogger('whiskers-review')

const leftOpen = (ref: PrRef) => (error: unknown) => {
  logger.warn({ ...ref, err: error }, 'a dropped review left its check open')
  reportError(error, { tags: { task: 'review', repo: `${ref.owner}/${ref.repo}` } })
}

/**
 * Shows on the commit that its review waits. Another container may drop the push before GitHub has
 * this check, and then finds none to finish: so this one looks again once it is there.
 */
async function showWaiting(ref: PrRef, review: Review): Promise<void> {
  if (!(await queueCheckRun(ref, review))) return
  const known = await getReview(review.id)
  if (known?.review.status === 'superseded') await closeUnreviewed(known.review)
}

/** Lets people and agents see a push wait, once it has its place in the queue. */
function show(push: ReviewPush, admission: ReviewAdmission): ReviewAdmission {
  const ref = refOf(push)
  logger.info({ ...ref, headSha: push.headSha, outcome: admission.outcome }, 'review asked for')
  if (admission.outcome === 'admitted') {
    void showWaiting(ref, admission.review).catch(leftOpen(ref))
    wakeReviewsOf(ref)
  }
  return admission
}

/**
 * Puts the push GitHub speaks of in the queue, where people and agents can see it wait. The review
 * a new base branch asks for is there already, whoever brought the news of it.
 */
export async function admitPush(
  { pull, github, replacement }: PullRequestNews,
  options: AdmissionOptions = {},
): Promise<ReviewAdmission> {
  const push = pushOf(pull, github)
  // Queued for the new base branch, which nobody asked for. Somebody who does gets a reading.
  if (replacement && options.isForced && !options.isReplacing) await admitReview(push, options)
  return show(push, replacement ?? (await admitReview(push, options)))
}

/**
 * Queues the whole diff of a head as we know it, while GitHub is silent about its pull request. The
 * review asks GitHub itself before anything else, more than once, and says so if that fails.
 */
export async function admitKnownHead(ref: PrRef, headSha: string): Promise<ReviewAdmission> {
  const push = knownPushOf(ref, headSha, await getPullRequest(ref))
  return show(push, await admitReview(push, { isForced: true }))
}

/** Clears what a newer push, or the end of the pull request, left without a point. */
export async function dropOutdated(ref: PrRef): Promise<void> {
  const dropped = await dropOutdatedReviews(ref)
  wakeReviewsOf(ref)
  // The rows are what counts; GitHub hears of it when it can.
  void Promise.all(dropped.map(closeUnreviewed)).catch(leftOpen(ref))
}
