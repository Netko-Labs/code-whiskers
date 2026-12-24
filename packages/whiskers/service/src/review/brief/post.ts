import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { hasGithubApp } from '../../github-access'
import { isBotLogin } from '../../shared/bot'
import { octokitFor, type PrRef } from '../github'
import { splitHidden } from '../render'
import { BRIEF_MARKER, ENDED_VERDICTS } from './constants'
import type { BriefPosting, MergeBrief } from './types'

const PAGE = 100

/** Without the App the bot writes as whoever owns the token, so the marker alone has to do. */
function isOwn(login: string | undefined): boolean {
  return !hasGithubApp() || isBotLogin(login, whiskersEnvConfig.github.botHandle)
}

/**
 * One brief per PR, edited in place so the thread never fills up. While the loop is still running
 * none is started, but one an earlier round left is brought up to date: people merge by it.
 */
export async function upsertBriefComment(
  ref: PrRef,
  { markdown, verdict }: Pick<MergeBrief, 'markdown' | 'verdict'>,
): Promise<BriefPosting> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const comments = await octokit.paginate(
    'GET /repos/{owner}/{repo}/issues/{issue_number}/comments',
    {
      owner: ref.owner,
      repo: ref.repo,
      issue_number: ref.prNumber,
      per_page: PAGE,
    },
  )
  const existing = comments.find(
    ({ body, user }) => splitHidden(body ?? '').hidden.includes(BRIEF_MARKER) && isOwn(user?.login),
  )
  if (existing?.body === markdown) return 'unchanged'
  if (existing) {
    await octokit.request('PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}', {
      owner: ref.owner,
      repo: ref.repo,
      comment_id: existing.id,
      body: markdown,
    })
    return 'edited'
  }
  if (!ENDED_VERDICTS.has(verdict)) return 'skipped'
  await octokit.request('POST /repos/{owner}/{repo}/issues/{issue_number}/comments', {
    owner: ref.owner,
    repo: ref.repo,
    issue_number: ref.prNumber,
    body: markdown,
  })
  return 'created'
}
