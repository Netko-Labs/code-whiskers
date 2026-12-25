import type { Review } from '@code-whiskers/whiskers-domain'
import { httpStatusOf, messageOf } from '../../shared/errors'
import {
  REACTION_HINT,
  type ReviewReport,
  renderFinding,
  renderFindingMarker,
  renderReviewBody,
  renderReviewMarker,
} from '../render'
import { octokitFor } from './client'
import { VERDICT_EVENT } from './constants'
import type { PrRef } from './types'

/** GitHub rejects APPROVE and REQUEST_CHANGES on your own pull request (422). */
function isOwnPullRequest(error: unknown): boolean {
  return httpStatusOf(error) === 422 && /your own pull request/i.test(messageOf(error))
}

/** The bot's word on a pull request without a finding in it; none where the bot may have no say. */
export async function postPrVerdict(
  ref: PrRef,
  headSha: string,
  verdict: 'approve' | 'request_changes',
  body: string,
): Promise<void> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  try {
    await octokit.request('POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews', {
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.prNumber,
      commit_id: headSha,
      body,
      event: VERDICT_EVENT[verdict],
    })
  } catch (error) {
    if (!isOwnPullRequest(error)) throw error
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
  const unanchored = review.findings.filter((f) => !inline.includes(f))
  const target = { owner: ref.owner, repo: ref.repo, headSha }

  const payload = {
    owner: ref.owner,
    repo: ref.repo,
    pull_number: ref.prNumber,
    commit_id: headSha,
    body: `${renderReviewBody(report, target, unanchored)}${renderReviewMarker(id)}`,
    comments: inline.map((f) => ({
      path: f.file,
      // SAFETY: filter above guarantees line is non-null for inline findings
      line: f.line as number,
      side: 'RIGHT' as const,
      body: `${renderFinding(f)}\n\n${REACTION_HINT}${renderFindingMarker(f)}`,
    })),
    // GitHub may have the review although it answered with an error: Octokit would post another.
    request: { retries: 0 },
  }
  try {
    const { data } = await octokit.request(
      'POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews',
      { ...payload, event: VERDICT_EVENT[review.verdict] },
    )
    return Number(data.id)
  } catch (error) {
    // Personal-token setups (dogfooding) demote to COMMENT so the findings still land.
    if (!isOwnPullRequest(error) || review.verdict === 'comment') throw error
    const { data } = await octokit.request(
      'POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews',
      { ...payload, event: 'COMMENT' },
    )
    return Number(data.id)
  }
}
