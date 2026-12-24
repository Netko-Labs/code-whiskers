import { GithubPullRequestSchema } from '@code-whiskers/whiskers-domain'
import { recordPullRequest } from '../../mutations'
import { GITHUB_ANSWER_MS } from '../constants'
import { octokitFor, type PrRef } from '../github'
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

/**
 * The same for someone who is waiting: a person, or GitHub with a webhook, which hangs up after ten
 * seconds. Left alone, Octokit sits out a silent connection for minutes and a rate limit for an hour.
 */
export async function askGithubInTime(ref: PrRef): Promise<PullRequestNews> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`no answer from GitHub in ${GITHUB_ANSWER_MS / 1_000}s`)),
      GITHUB_ANSWER_MS,
    )
  })
  return await Promise.race([askGithub(ref), deadline]).finally(() => clearTimeout(timer))
}
