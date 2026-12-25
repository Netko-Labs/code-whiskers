import { linkFindingThreads } from '../../mutations'
import { octokitFor, type PrRef } from '../github'
import { findingIdentityOf } from '../render'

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
