import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import type { Review } from '@code-whiskers/whiskers-domain'
import {
  type AdmissionOptions,
  admitReview,
  dropOutdatedReviews,
  type ReviewAdmission,
} from '../../mutations'
import { getReview } from '../../queries'
import { queueCheckRun } from '../check-run'
import type { PrRef } from '../github'
import { closeUnreviewed } from './failure'
import { wakeReviewsOf } from './flights'
import type { PullRequestNews } from './types'
import { messageOf, pushOf, refOf } from './utils'

const logger = createLogger('whiskers-review')

const leftOpen = (ref: PrRef) => (error: unknown) => {
  logger.warn({ ...ref, err: messageOf(error) }, 'a dropped review left its check open')
  reportError(error, { tags: { task: 'review', repo: `${ref.owner}/${ref.repo}` } })
}

/**
 * Shows on the commit that its review waits. Another container may drop the push before GitHub has
 * this check, and then finds none to finish: so this one looks again once it is there.
 */
async function showWaiting(ref: PrRef, { id, headSha }: Review): Promise<void> {
  if (!(await queueCheckRun(ref, headSha))) return
  const known = await getReview(id)
  if (known?.review.status === 'superseded') await closeUnreviewed(known.review)
}

/**
 * Puts the push GitHub speaks of in the queue, where people and agents can see it wait. A new base
 * branch has it read whole, whoever brings the news: its own webhook may come late, or never.
 */
export async function admitPush(
  { pull, github, isNewBase }: PullRequestNews,
  options: AdmissionOptions = {},
): Promise<ReviewAdmission> {
  const push = pushOf(pull, github)
  const ref = refOf(push)
  const admission = await admitReview(
    push,
    isNewBase ? { isForced: true, isReplacing: true } : options,
  )
  logger.info({ ...ref, headSha: push.headSha, outcome: admission.outcome }, 'review asked for')
  if (admission.outcome === 'admitted') {
    void showWaiting(ref, admission.review).catch(leftOpen(ref))
    wakeReviewsOf(ref)
  }
  return admission
}

/** Clears what a newer push, or the end of the pull request, left without a point. */
export async function dropOutdated(ref: PrRef): Promise<void> {
  const dropped = await dropOutdatedReviews(ref)
  wakeReviewsOf(ref)
  // The rows are what counts; GitHub hears of it when it can.
  void Promise.all(dropped.map(closeUnreviewed)).catch(leftOpen(ref))
}
