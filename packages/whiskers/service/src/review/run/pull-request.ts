import { createLogger } from '@code-whiskers/logger'
import { GithubPullRequestSchema } from '@code-whiskers/whiskers-domain'
import { type PullRequestFacts, type RecordedPullRequest, recordPullRequest } from '../../mutations'
import { getOpenPullRequestsOn } from '../../queries'
import { busyWith } from '../../shared/busy'
import { GITHUB_ANSWER_MS } from '../constants'
import { octokitFor, type PrRef } from '../github'
import { inTime } from '../in-time'
import { applyDecision } from '../recompute'
import { confirmEnding } from './failure'
import type { PullRequestNews } from './types'
import { factsOf, messageOf } from './utils'

const logger = createLogger('whiskers-review')

/** Has the check of a commit speak of this pull request, now that another one is off that commit. */
async function letGo(ref: PrRef): Promise<void> {
  await confirmEnding(ref).catch((error: unknown) => {
    logger.warn({ ...ref, err: messageOf(error) }, 'the check may be about another pull request')
  })
  await applyDecision(ref)
}

/**
 * Keeps what GitHub says of a pull request; `askedAs` is the name it was asked under, if it was.
 * What held this one also held the others with the same head: a commit has one check.
 */
export async function remember(
  facts: PullRequestFacts,
  askedAs?: PrRef,
): Promise<RecordedPullRequest> {
  const recorded = await recordPullRequest(facts, askedAs)
  const { pull, leftHead } = recorded
  const { owner, repo } = pull
  const others = leftHead ? await getOpenPullRequestsOn(pull, leftHead) : []
  for (const prNumber of others) void busyWith(letGo({ owner, repo, prNumber }))
  return recorded
}

/** Asks GitHub about a pull request and keeps the answer. */
export async function askGithub(ref: PrRef): Promise<PullRequestNews> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
    owner: ref.owner,
    repo: ref.repo,
    pull_number: ref.prNumber,
  })
  const github = GithubPullRequestSchema.parse(data)
  return { github, ...(await remember(factsOf(github), ref)) }
}

/** The same for someone who waits: a person, or GitHub with a webhook, which gives us ten seconds. */
export async function askGithubInTime(ref: PrRef): Promise<PullRequestNews> {
  return await inTime(askGithub(ref), GITHUB_ANSWER_MS)
}
