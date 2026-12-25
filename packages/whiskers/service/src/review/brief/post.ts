import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { hasGithubApp } from '../../github-access'
import { isBotLogin } from '../../shared/bot'
import { octokitFor, type PrRef } from '../github'
import { splitHidden } from '../render'
import { BRIEF_MARKER, ENDED_VERDICTS } from './constants'
import type { BriefComment, BriefPosting, MergeBrief } from './types'

const PAGE = 100

/** Without the App the bot writes as whoever owns the token, so the marker alone has to do. */
function isOwn(login: string | undefined): boolean {
  return !hasGithubApp() || isBotLogin(login, whiskersEnvConfig.github.botHandle)
}

/** The bot's briefs on a pull request, the oldest first. */
async function briefsOf({ owner, repo, prNumber }: PrRef): Promise<BriefComment[]> {
  const octokit = await octokitFor(owner, repo)
  const comments = await octokit.paginate(
    'GET /repos/{owner}/{repo}/issues/{issue_number}/comments',
    { owner, repo, issue_number: prNumber, per_page: PAGE },
  )
  return comments.filter(
    ({ body, user }) => splitHidden(body ?? '').hidden.includes(BRIEF_MARKER) && isOwn(user?.login),
  )
}

async function bringUpToDate(
  { owner, repo }: PrRef,
  { id, body }: BriefComment,
  markdown: string,
): Promise<BriefPosting> {
  if (body === markdown) return 'unchanged'
  const octokit = await octokitFor(owner, repo)
  await octokit.request('PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}', {
    owner,
    repo,
    comment_id: id,
    body: markdown,
  })
  return 'edited'
}

/**
 * One brief per PR, edited in place so the thread never fills up. While the loop is still running
 * none is started, but one an earlier round left is brought up to date: people merge by it.
 */
export async function upsertBriefComment(
  ref: PrRef,
  { markdown, verdict, isReplaced }: Pick<MergeBrief, 'markdown' | 'verdict' | 'isReplaced'>,
): Promise<BriefPosting> {
  const [existing] = await briefsOf(ref)
  if (existing) return await bringUpToDate(ref, existing, markdown)
  if (isReplaced || !ENDED_VERDICTS.has(verdict)) return 'skipped'

  const { owner, repo, prNumber } = ref
  const octokit = await octokitFor(owner, repo)
  const { data: ours } = await octokit.request(
    'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
    { owner, repo, issue_number: prNumber, body: markdown },
  )
  // While one worker replaces another, both can begin one at the same moment. Only the first is
  // edited from then on: the other would go on saying Ready to merge whatever comes.
  const [first] = await briefsOf(ref)
  if (!first || first.id === ours.id) return 'created'
  await octokit.request('DELETE /repos/{owner}/{repo}/issues/comments/{comment_id}', {
    owner,
    repo,
    comment_id: ours.id,
  })
  return await bringUpToDate(ref, first, markdown)
}
