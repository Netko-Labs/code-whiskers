import {
  askIfChanged,
  keyOfPull,
  octokitFor,
  type PrRef,
  splitHidden,
  threadRootOf,
} from '../review'
import { appName } from '../shared/bot'
import { MAX_COMMENT_PAGES, PAGE_SIZE } from './constants'
import type { GivenReaction, ListedComment, ReactionContent, ScannedComment } from './types'

function scanned(comment: ListedComment): ScannedComment {
  const { in_reply_to_id: first, reactions } = comment
  const root = threadRootOf(comment)
  return {
    ...root,
    // Of a reply only the marks the bot hid in it matter here, and hundreds are kept.
    body: first ? splitHidden(root.body).hidden : root.body,
    inReplyToId: first ? Number(first) : null,
    reactions: {
      '-1': reactions?.['-1'] ?? 0,
      rocket: reactions?.rocket ?? 0,
      confused: reactions?.confused ?? 0,
    },
  }
}

/**
 * The review comments of a pull request, with how often each was reacted to. The newest first: a
 * finding is then never read without the replies that say what became of its reactions.
 */
export async function listReviewComments(ref: PrRef): Promise<ScannedComment[]> {
  const { owner, repo, prNumber } = ref
  const octokit = await octokitFor(owner, repo)
  const comments: ScannedComment[] = []
  for (let page = 1; page <= MAX_COMMENT_PAGES; page += 1) {
    const found = await askIfChanged(
      `${keyOfPull(ref)} comments ${page} ${appName()}`,
      (headers) =>
        octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}/comments', {
          owner,
          repo,
          pull_number: prNumber,
          sort: 'created',
          direction: 'desc',
          per_page: PAGE_SIZE,
          page,
          headers,
        }),
      (data) => data.map(scanned),
    )
    comments.push(...found)
    if (found.length < PAGE_SIZE) break
  }
  return comments
}

export async function listReactions(
  { owner, repo }: PrRef,
  commentId: number,
  content: ReactionContent,
): Promise<GivenReaction[]> {
  const octokit = await octokitFor(owner, repo)
  return await askIfChanged(
    `${owner}/${repo} reactions ${commentId} ${content}`,
    (headers) =>
      octokit.request('GET /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions', {
        owner,
        repo,
        comment_id: commentId,
        content,
        per_page: PAGE_SIZE,
        headers,
      }),
    // The `content` filter is GitHub's; the check is ours — another emoji must never authorize this one.
    (data) =>
      data
        .filter((reaction) => reaction.content === content)
        .map(({ id, user }) => ({
          id: String(id),
          login: user?.login,
          isBot: user?.type === 'Bot',
        })),
  )
}
