import { octokitFor } from './client'
import type { PrConversation, PrRef } from './types'

const PAGE_SIZE = 100
const LAST_PAGE = /[?&]page=(\d+)[^>]*>; rel="last"/

/** GitHub lists these oldest first and cannot turn them around: past a page, the last two count. */
async function newest<T>(
  fetchPage: (page: number) => Promise<{ data: T[]; headers?: { link?: string } }>,
): Promise<T[]> {
  const { data, headers } = await fetchPage(1)
  const last = Number(LAST_PAGE.exec(headers?.link ?? '')?.[1] ?? 1)
  if (last === 1) return data
  const [before, end] = await Promise.all([
    last === 2 ? { data } : fetchPage(last - 1),
    fetchPage(last),
  ])
  return [...before.data, ...end.data].slice(-PAGE_SIZE)
}

/** The newest that people said on this PR, a hundred of each kind at most, and whether all of it came. */
export async function fetchPrConversation({
  owner,
  repo,
  prNumber,
}: PrRef): Promise<PrConversation> {
  const octokit = await octokitFor(owner, repo)
  const args = { owner, repo, per_page: PAGE_SIZE }
  let isUnread = false
  const without = (): [] => {
    isUnread = true
    return []
  }

  const [reviews, discussion, inline] = await Promise.all([
    newest((page) =>
      octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews', {
        ...args,
        pull_number: prNumber,
        page,
      }),
    ).catch(without),
    newest((page) =>
      octokit.request('GET /repos/{owner}/{repo}/issues/{issue_number}/comments', {
        ...args,
        issue_number: prNumber,
        page,
      }),
    ).catch(without),
    octokit
      .request('GET /repos/{owner}/{repo}/pulls/{pull_number}/comments', {
        ...args,
        pull_number: prNumber,
        sort: 'created',
        direction: 'desc',
      })
      .then((r) => r.data)
      .catch(without),
  ])

  return {
    isUnread,
    verdicts: reviews.map((r) => ({
      author: r.user?.login ?? 'unknown',
      state: r.state ?? '',
      body: r.body ?? '',
      at: r.submitted_at,
    })),
    discussion: discussion.map((c) => ({
      author: c.user?.login ?? 'unknown',
      body: c.body ?? '',
      at: c.created_at,
    })),
    inline: inline.map((c) => ({
      author: c.user?.login ?? 'unknown',
      path: c.path,
      line: c.line ?? c.original_line ?? null,
      body: c.body ?? '',
      isReply: !!c.in_reply_to_id,
      at: c.created_at,
    })),
  }
}
