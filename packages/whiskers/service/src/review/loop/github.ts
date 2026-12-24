import { createLogger } from '@code-whiskers/logger'
import { linkFindingThreads } from '../../mutations'
import { answerThread, octokitFor, type PrRef } from '../github'
import { findingIdentityOf, renderFixedReply } from '../render'
import type { PriorThread } from '../types'

const logger = createLogger('whiskers-review')

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Each inline comment of the review just posted, by the finding id it carries. */
export async function linkPostedThreads(
  ref: PrRef,
  reviewId: string,
  githubReviewId: number,
): Promise<Map<string, string>> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const comments = await octokit.paginate(
    'GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews/{review_id}/comments',
    {
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.prNumber,
      review_id: githubReviewId,
      per_page: 100,
    },
  )
  const urls = new Map<string, string>()
  for (const comment of comments) {
    const { fingerprint } = findingIdentityOf(comment.body)
    if (fingerprint) urls.set(fingerprint, comment.html_url)
  }
  await linkFindingThreads(reviewId, urls)
  return urls
}

/**
 * Says "Fixed in <sha>." on each fixed blocker's thread and resolves it. GitHub refuses the second
 * half without the App's contents write permission, on top of the pull requests one that posting
 * reviews takes. Never throws: a thread left open is the safe failure.
 */
export async function resolveFixedThreads(
  ref: PrRef,
  headSha: string,
  threads: PriorThread[],
): Promise<number> {
  let resolved = 0
  for (const thread of threads) {
    if (!thread.id) continue
    try {
      await answerThread(ref, thread.id, renderFixedReply(headSha), 'resolve')
      resolved += 1
    } catch (error) {
      logger.warn({ ...ref, thread: thread.url, err: messageOf(error) }, 'fixed thread left open')
    }
  }
  return resolved
}
