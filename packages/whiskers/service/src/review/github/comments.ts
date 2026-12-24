import { octokitFor } from './client'
import type { Asked, PrRef, ThreadRoot } from './types'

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

/** GitHub replies attach to the first comment of a thread, never to a reply. */
export async function fetchThreadRoot(ref: PrRef, commentId: number): Promise<ThreadRoot> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const read = async (id: number) =>
    (
      await octokit.request('GET /repos/{owner}/{repo}/pulls/comments/{comment_id}', {
        owner: ref.owner,
        repo: ref.repo,
        comment_id: id,
      })
    ).data
  const comment = await read(commentId)
  const root = comment.in_reply_to_id ? await read(Number(comment.in_reply_to_id)) : comment
  return {
    id: Number(root.id),
    path: root.path,
    startLine: root.start_line ?? root.original_start_line ?? null,
    line: root.line ?? root.original_line ?? null,
    isOutdated: !root.line && !!root.original_line,
    body: root.body,
    author: root.user?.login ?? '',
  }
}

/** Answers a request where it was made: on its thread, or in the conversation by name. */
export async function replyWhereAsked(ref: PrRef, asked: Asked, body: string): Promise<void> {
  if (asked.commentId === null) {
    await postPrComment(ref, `@${asked.author} ${body}`)
    return
  }
  const root = await fetchThreadRoot(ref, asked.commentId)
  await replyToReviewComment(ref, root.id, body)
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
