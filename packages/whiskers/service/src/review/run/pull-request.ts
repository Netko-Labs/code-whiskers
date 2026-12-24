import { GithubPullRequestSchema } from '@code-whiskers/whiskers-domain'
import { recordPullRequest } from '../../mutations'
import { GITHUB_ANSWER_MS } from '../constants'
import { octokitFor, type PrRef } from '../github'
import { inTime } from '../in-time'
import type { PullRequestNews } from './types'
import { factsOf } from './utils'

/** Asks GitHub about a pull request and keeps the answer. */
export async function askGithub(ref: PrRef): Promise<PullRequestNews> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
    owner: ref.owner,
    repo: ref.repo,
    pull_number: ref.prNumber,
  })
  const github = GithubPullRequestSchema.parse(data)
  return { github, ...(await recordPullRequest(factsOf(github), ref)) }
}

/** The same for someone who waits: a person, or GitHub with a webhook, which gives us ten seconds. */
export async function askGithubInTime(ref: PrRef): Promise<PullRequestNews> {
  return await inTime(askGithub(ref), GITHUB_ANSWER_MS)
}
