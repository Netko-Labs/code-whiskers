import type { Review } from '@code-whiskers/whiskers-domain'
import { httpStatusOf, messageOf } from '../../shared/errors'
import {
  type ReviewReport,
  renderFindingComment,
  renderReviewBody,
  renderReviewMarker,
} from '../render'
import { isRepositoryWatched } from '../watching'
import { octokitFor } from './client'
import { VERDICT_EVENT } from './constants'
import { isQuotaSpent } from './quota'
import type { PrRef } from './types'

/** What was asked for is wrong, and not merely asked for too fast. */
const isUnprocessable = (error: unknown): boolean =>
  httpStatusOf(error) === 422 && !isQuotaSpent(error)

/** GitHub rejects APPROVE and REQUEST_CHANGES on your own pull request (422). */
function isOwnPullRequest(error: unknown): boolean {
  return httpStatusOf(error) === 422 && /your own pull request/i.test(messageOf(error))
}

/**
 * The bot's word on a pull request without a finding in it. False where it is not said: the bot may
 * have no say there, and in a paused repository it approves nothing. It takes back a block that is
 * settled all the same.
 */
export async function postPrVerdict(
  ref: PrRef,
  headSha: string,
  verdict: 'approve' | 'request_changes',
  body: string,
): Promise<boolean> {
  if (verdict === 'approve' && !(await isRepositoryWatched(`${ref.owner}/${ref.repo}`)))
    return false
  const octokit = await octokitFor(ref.owner, ref.repo)
  try {
    await octokit.request('POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews', {
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.prNumber,
      commit_id: headSha,
      body,
      event: VERDICT_EVENT[verdict],
      // As in `postPrReview`: whoever tries again looks first whether GitHub has it.
      request: { retries: 0 },
    })
    return true
  } catch (error) {
    if (!isOwnPullRequest(error)) throw error
    return false
  }
}

/**
 * One PR review: inline comments for findings with commentable lines, the rest
 * folded into the review body. Verdict maps straight onto GitHub's event.
 * Returns GitHub's id for the posted review.
 */
export async function postPrReview(
  ref: PrRef,
  { id, headSha }: Pick<Review, 'id' | 'headSha'>,
  report: ReviewReport,
  commentable: Map<string, Set<number>>,
): Promise<number> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { review } = report
  const inline = review.findings.filter(
    (f) => f.line !== null && commentable.get(f.file)?.has(f.line),
  )
  const target = { owner: ref.owner, repo: ref.repo, headSha }
  const event = VERDICT_EVENT[review.verdict]

  const post = async (as: typeof event, placed: typeof inline): Promise<number> => {
    const unplaced = review.findings.filter((f) => !placed.includes(f))
    const { data } = await octokit.request(
      'POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews',
      {
        owner: ref.owner,
        repo: ref.repo,
        pull_number: ref.prNumber,
        commit_id: headSha,
        event: as,
        body: `${renderReviewBody(report, target, unplaced)}${renderReviewMarker(id)}`,
        comments: placed.map((f) => ({
          path: f.file,
          // SAFETY: filter above guarantees line is non-null for inline findings
          line: f.line as number,
          side: 'RIGHT' as const,
          body: renderFindingComment(f),
        })),
        // GitHub may have the review although it answered with an error: Octokit would post another.
        request: { retries: 0 },
      },
    )
    return Number(data.id)
  }

  try {
    return await post(event, inline)
  } catch (error) {
    // Personal-token setups (dogfooding) demote to COMMENT so the findings still land.
    if (isOwnPullRequest(error) && event !== 'COMMENT') return await post('COMMENT', inline)
    // GitHub refuses all of a review for one comment it does not take, and this one is paid for.
    if (isUnprocessable(error) && inline.length > 0) return await post(event, [])
    throw error
  }
}
