import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { isBotLogin } from '../../shared/bot'
import { findingTitleOf } from '../render'
import type { HttpFailure } from '../types'
import { octokitFor } from './client'
import type { PrRef, ReviewComment, ThreadRoot } from './types'

/** A thread, by the comment that opened it. */
export function threadRootOf(comment: ReviewComment): ThreadRoot {
  const author = comment.user?.login ?? ''
  const isOwn = isBotLogin(author, whiskersEnvConfig.github.botHandle)
  return {
    id: Number(comment.id),
    path: comment.path,
    startLine: comment.start_line ?? comment.original_start_line ?? null,
    line: comment.line ?? comment.original_line ?? null,
    isOutdated: !comment.line && !!comment.original_line,
    body: comment.body,
    author,
    finding: isOwn ? findingTitleOf(comment.body) : null,
  }
}

/** `rootId` is the thread's first comment: GitHub attaches replies there, never to a reply. */
export async function fetchThreadRoot({ owner, repo }: PrRef, rootId: number): Promise<ThreadRoot> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls/comments/{comment_id}', {
    owner,
    repo,
    comment_id: rootId,
  })
  return threadRootOf(data)
}

/** The thread a comment is in, or opened. Where the first comment was deleted, this one stands in. */
export async function threadOfComment(ref: PrRef, comment: ReviewComment): Promise<ThreadRoot> {
  if (!comment.in_reply_to_id) return threadRootOf(comment)
  try {
    return await fetchThreadRoot(ref, Number(comment.in_reply_to_id))
  } catch (error) {
    if ((error as HttpFailure | null)?.status !== 404) throw error
    return threadRootOf(comment)
  }
}
