import { octokitFor } from './client'
import type { PrRef, ReviewThreadsPage } from './types'

/**
 * Mark the review thread containing `commentId` as resolved — REST has no
 * endpoint for this, so it's a GraphQL lookup + mutation. No-op when the
 * thread can't be found.
 */
export async function resolveThreadForComment(
  { owner, repo, prNumber }: PrRef,
  commentId: number,
): Promise<void> {
  const octokit = await octokitFor(owner, repo)
  let cursor: string | null = null
  do {
    const page: ReviewThreadsPage = await octokit.graphql(
      `query($owner: String!, $repo: String!, $pr: Int!, $cursor: String) {
        repository(owner: $owner, name: $repo) {
          pullRequest(number: $pr) {
            reviewThreads(first: 100, after: $cursor) {
              pageInfo { hasNextPage endCursor }
              nodes { id comments(first: 100) { nodes { databaseId } } }
            }
          }
        }
      }`,
      { owner, repo, pr: prNumber, cursor },
    )
    const threads = page.repository.pullRequest.reviewThreads
    const match = threads.nodes.find((t) =>
      t.comments.nodes.some((c) => c.databaseId === commentId),
    )
    if (match) {
      await octokit.graphql(
        'mutation($id: ID!) { resolveReviewThread(input: { threadId: $id }) { thread { id } } }',
        { id: match.id },
      )
      return
    }
    cursor = threads.pageInfo.hasNextPage ? threads.pageInfo.endCursor : null
  } while (cursor)
}

/** Closes a thread or opens it again, without a word. */
export async function changeThread(
  { owner, repo }: PrRef,
  threadId: string,
  change: 'resolve' | 'unresolve',
): Promise<void> {
  const octokit = await octokitFor(owner, repo)
  await octokit.graphql(
    `mutation($id: ID!) { ${change}ReviewThread(input: { threadId: $id }) { thread { id } } }`,
    { id: threadId },
  )
}

/**
 * Closes a thread or opens it again, and says why. In this order: the words on a thread GitHub
 * then refuses to close would read as if somebody had opened it again.
 */
export async function answerThread(
  ref: PrRef,
  threadId: string,
  body: string,
  change: 'resolve' | 'unresolve',
): Promise<void> {
  await changeThread(ref, threadId, change)
  const octokit = await octokitFor(ref.owner, ref.repo)
  await octokit.graphql(
    `mutation($id: ID!, $body: String!) {
      addPullRequestReviewThreadReply(input: { pullRequestReviewThreadId: $id, body: $body }) {
        comment { id }
      }
    }`,
    { id: threadId, body },
  )
}
