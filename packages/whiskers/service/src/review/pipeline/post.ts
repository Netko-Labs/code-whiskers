import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { commentableLines } from '../chunk'
import { fetchPrDiff, type PrRef, postPrReview } from '../github'
import { linkPostedThreads, withThreadUrls } from '../loop'
import {
  dismissStaleBlocks,
  findPostedReview,
  ownVerdict,
  withdrawApprovals,
} from '../review-state'
import type { ClosedRound } from '../types'
import type { PipelineAttempt, PipelineResult } from './types'
import { warnWithout } from './utils'

const logger = createLogger('whiskers-review')

/**
 * GitHub sees only what is new; the console keeps every open finding. Which verdict GitHub shows is
 * asked and not remembered: a ruleset dismisses approvals on push, and a worker that is gone may
 * have posted one its review never came to. A block somebody dismissed there is not put back.
 */
async function isNews(ref: PrRef, { report, loop, previous }: PipelineResult): Promise<boolean> {
  if (loop.fresh.length > 0) return true
  const { verdict } = report.review
  const isRepeated = previous?.review.verdict === verdict
  const standing = await ownVerdict(ref).catch(
    warnWithout('standing verdict', isRepeated ? { verdict, isCounted: true } : undefined),
  )
  if (standing?.verdict === verdict) return !standing.isCounted
  return !isRepeated || verdict === 'approve' || standing?.verdict === 'approve'
}

/** GitHub's id of the review posted, or null for a round that has nothing new to say. */
async function postNews(
  ref: PrRef,
  review: Review,
  round: PipelineResult,
  attempt: PipelineAttempt,
): Promise<number | null> {
  const { report, loop, settledCount: settled } = round
  const diff = (await isNews(ref, round)) ? (round.diff ?? (await fetchPrDiff(ref))) : null
  await attempt.checkpoint('post')
  if (diff === null) {
    logger.info({ ...ref, headSha: review.headSha }, 'nothing new since the last review')
    return null
  }
  // Until GitHub answers nobody knows whether it has the review.
  attempt.postedAs = undefined
  return await postPrReview(
    ref,
    review,
    {
      ...report,
      review: { ...report.review, findings: loop.fresh },
      carried: { open: loop.findings.length - loop.fresh.length, settled },
    },
    commentableLines(diff),
  )
}

/**
 * Tells GitHub what is new, unless it has that already, and keeps the bot's standing there in line
 * with the verdict. Returns the round with the place each new finding got.
 */
export async function postRound(
  ref: PrRef,
  review: Review,
  round: PipelineResult,
  attempt: PipelineAttempt,
): Promise<ClosedRound> {
  const { verdict } = round.report.review
  if (attempt.postedAs === undefined) attempt.postedAs = await findPostedReview(ref, review.id)
  attempt.postedAs ??= await postNews(ref, review, round, attempt)
  const threadUrls = attempt.postedAs
    ? await linkPostedThreads(ref, review.id, attempt.postedAs).catch(
        warnWithout('posted thread links', new Map<string, string>()),
      )
    : new Map<string, string>()
  // Only a clean review, which a partial one never is, lifts earlier blocks.
  if (verdict === 'approve') {
    await dismissStaleBlocks(ref, review.headSha).catch(warnWithout('stale review dismissal', 0))
  }
  // GitHub keeps an approval of an older push standing, and a comment does not replace it.
  if (verdict === 'comment') {
    await withdrawApprovals(ref, review.headSha).catch(warnWithout('approval withdrawal', 0))
  }
  return withThreadUrls(round.loop, threadUrls)
}
