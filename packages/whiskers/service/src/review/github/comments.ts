import type { HttpFailure } from '../types'
import { octokitFor } from './client'
import type { Asked, PrRef } from './types'

export async function postPrComment({ owner, repo, prNumber }: PrRef, body: string): Promise<void> {
  const octokit = await octokitFor(owner, repo)
  await octokit.request('POST /repos/{owner}/{repo}/issues/{issue_number}/comments', {
    owner,
    repo,
    issue_number: prNumber,
    body,
  })
}

export async function replyToReviewComment(
  { owner, repo, prNumber }: PrRef,
  commentId: number,
  body: string,
): Promise<string> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request(
    'POST /repos/{owner}/{repo}/pulls/{pull_number}/comments/{comment_id}/replies',
    { owner, repo, pull_number: prNumber, comment_id: commentId, body },
  )
  return data.html_url
}

/** The thread's first comment is gone, and nothing can be attached to it any more. */
function isThreadGone(error: unknown): boolean {
  const { status } = (error ?? {}) as HttpFailure
  return status === 404 || status === 422
}

/**
 * Answers a request where it was made: on its thread, or in the conversation by name. There too when
 * the thread was deleted meanwhile, except for a coding agent, whose name is nobody's on GitHub.
 */
export async function replyWhereAsked(
  ref: PrRef,
  { author, isAgent = false, thread }: Asked,
  body: string,
): Promise<void> {
  if (thread) {
    try {
      await replyToReviewComment(ref, thread.id, body)
      return
    } catch (error) {
      if (isAgent || !isThreadGone(error)) throw error
    }
  }
  await postPrComment(ref, `@${author} ${body}`)
}

export async function acknowledge(ref: PrRef, commentId: number, isReviewComment: boolean) {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const route = isReviewComment
    ? 'POST /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions'
    : 'POST /repos/{owner}/{repo}/issues/comments/{comment_id}/reactions'
  await octokit.request(route, {
    owner: ref.owner,
    repo: ref.repo,
    comment_id: commentId,
    content: 'eyes',
  })
}
