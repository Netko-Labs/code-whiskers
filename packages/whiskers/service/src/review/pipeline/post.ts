import { createLogger } from '@code-whiskers/logger'
import { commentableLines } from '../chunk'
import { postPrReview } from '../github'
import { linkPostedThreads } from '../loop'
import { dismissStaleBlocks, hasStandingApproval, withdrawApprovals } from '../review-state'
import type { PostInput } from './types'
import { warnWithout } from './utils'

const logger = createLogger('whiskers-review')

/**
 * Tells GitHub what is new, and keeps the bot's standing there in line with the verdict. Returns
 * where each new finding was posted, by its id.
 */
export async function postRound(input: PostInput): Promise<Map<string, string>> {
  const { ref, headSha, review, report, loop, diff, previous, attempt } = input
  const { verdict } = report.review
  let threadUrls = new Map<string, string>()
  // GitHub sees only what is new; the console keeps every open finding. An approval GitHub
  // dismissed on push (a stale-approval ruleset) is posted again, or the PR stays gated.
  const isApprovalLost =
    verdict === 'approve' &&
    !(await hasStandingApproval(ref).catch(warnWithout('standing approval', true)))
  const isUnchanged =
    loop.fresh.length === 0 &&
    previous !== undefined &&
    previous.review.verdict === verdict &&
    !isApprovalLost
  await attempt.checkpoint('post')
  if (attempt.isPosted) {
    logger.info({ ...ref, headSha }, 'an earlier attempt already posted this review')
  } else if (isUnchanged) {
    logger.info({ ...ref, headSha }, 'nothing new since the last review — no GitHub review posted')
  } else {
    const githubReviewId = await postPrReview(
      ref,
      headSha,
      {
        ...report,
        review: { ...report.review, findings: loop.fresh },
        carried: {
          open: loop.findings.length - loop.fresh.length,
          settled: input.settledCount,
        },
      },
      commentableLines(diff),
    )
    attempt.isPosted = true
    threadUrls = await linkPostedThreads(ref, review.id, githubReviewId).catch(
      warnWithout('posted thread links', threadUrls),
    )
  }
  // Only a clean review, which a partial one never is, lifts earlier blocks.
  if (verdict === 'approve') {
    await dismissStaleBlocks(ref, headSha).catch(warnWithout('stale review dismissal', 0))
  }
  // GitHub keeps an approval of an older push standing, and a comment does not replace it.
  if (verdict === 'comment') {
    await withdrawApprovals(ref, headSha).catch(warnWithout('approval withdrawal', 0))
  }
  return threadUrls
}
