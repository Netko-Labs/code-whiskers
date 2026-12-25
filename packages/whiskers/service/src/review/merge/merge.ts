import { createLogger } from '@code-whiskers/logger'
import type { AgentMergeBody } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import { getPullRequestContract, hasStandingVerdict, isReviewedBase } from '../../queries'
import { httpStatusOf, messageOf } from '../../shared/errors'
import { CHECK_NAME } from '../constants'
import { octokitFor, type PrRef } from '../github'
import { inTime } from '../in-time'
import { applyDecision } from '../recompute'
import { isTransient } from '../retry'
import { COUNTING_MS, GRAPHQL_METHOD, HISTORY_DEPTH, QUEUE_ONLY, QUEUE_REFUSAL } from './constants'
import type { BaseRules, MergeMethod, MergeOutcome } from './types'
import { blockedReason, historyOf, pickMergeMethod } from './utils'

const logger = createLogger('whiskers-merge')

/** The base branch's active rules: allowed merge methods and required checks, rulesets and classic. */
async function baseRules(octokit: Octokit, ref: PrRef, branch: string): Promise<BaseRules> {
  const [rules, protection] = await Promise.all([
    octokit
      .request('GET /repos/{owner}/{repo}/rules/branches/{branch}', {
        owner: ref.owner,
        repo: ref.repo,
        branch,
        per_page: 100,
      })
      .then(({ data }) => data)
      .catch(() => []),
    octokit
      .request('GET /repos/{owner}/{repo}/branches/{branch}', {
        owner: ref.owner,
        repo: ref.repo,
        branch,
      })
      .then(({ data }) => data.protection?.required_status_checks?.contexts ?? [])
      .catch(() => [] as string[]),
  ])
  let allowed: MergeMethod[] | null = null
  const requiredChecks = [...protection]
  for (const rule of rules) {
    if (rule.type === 'pull_request') {
      const methods = rule.parameters?.allowed_merge_methods
      if (methods) allowed = allowed ? allowed.filter((m) => methods.includes(m)) : [...methods]
    }
    if (rule.type === 'required_status_checks') {
      const checks = rule.parameters?.required_status_checks ?? []
      requiredChecks.push(...checks.map((check) => check.context))
    }
  }
  return { allowed, requiredChecks, hasQueue: rules.some(({ type }) => type === 'merge_queue') }
}

/** GitHub's own words, unless it broke: then nobody knows what it did, which is no refusal. */
function refusalOf(what: string, error: unknown): MergeOutcome {
  // GraphQL refuses without a status.
  if (httpStatusOf(error) !== undefined && isTransient(error)) throw error
  return { error: `GitHub refused ${what}: ${messageOf(error)}` }
}

async function enableAutoMerge(
  octokit: Octokit,
  nodeId: string,
  method: MergeMethod,
  head: string,
): Promise<void> {
  await octokit.graphql(
    `mutation ($id: ID!, $mergeMethod: PullRequestMergeMethod!, $head: GitObjectID) {
      enablePullRequestAutoMerge(
        input: { pullRequestId: $id, mergeMethod: $mergeMethod, expectedHeadOid: $head }
      ) { clientMutationId }
    }`,
    // Octokit sends no question with a variable called `method`.
    { id: nodeId, mergeMethod: GRAPHQL_METHOD[method], head },
  )
}

/** Whether the commit is still cleared: the caller was told so by an earlier request. */
async function isCleared(ref: PrRef, sha: string): Promise<boolean> {
  const contract = await getPullRequestContract(ref.owner, ref.repo, ref.prNumber, sha)
  return contract?.verdict === 'mergeable' && (await hasStandingVerdict(ref, sha))
}

/**
 * Why the verdict does not clear this commit once all that people decided by now is counted, or null.
 * The worker may not have heard of a decision yet, and one it is telling GitHub of is not stored.
 */
async function objectionTo(ref: PrRef, sha: string): Promise<string | null> {
  const counted = await inTime(applyDecision(ref), COUNTING_MS).catch(() => null)
  if (!(await isCleared(ref, sha))) {
    return 'the verdict on this commit no longer stands; ask whether it is ready again'
  }
  return counted && 'contract' in counted
    ? null
    : 'what people decided about its findings is not counted yet; call again in a minute'
}

/** The commit a pull request was merged as, or null when it is not, or GitHub does not say. */
async function mergeCommitOf(octokit: Octokit, ref: PrRef): Promise<string | null> {
  try {
    const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.prNumber,
    })
    return data.merged ? data.merge_commit_sha : null
  } catch {
    return null
  }
}

/**
 * Merges a pull request studio already cleared (key scope, agent merge on, readiness), with the
 * method the repository allows. Never bypasses anything: GitHub's own mergeability, the head sha
 * and every ruleset still decide. `isAuto` turns on GitHub's auto-merge instead, only where the
 * reviewer's check is a required one, so GitHub itself waits for the review.
 */
export async function mergePullRequest(body: AgentMergeBody): Promise<MergeOutcome> {
  const { pr: ref } = body
  const octokit = await octokitFor(ref.owner, ref.repo)
  const [{ data: repo }, { data: pull }] = await Promise.all([
    octokit.request('GET /repos/{owner}/{repo}', { owner: ref.owner, repo: ref.repo }),
    octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.prNumber,
    }),
  ])
  const base = pull.base.ref
  // On the commit there is still the green check of the old diff, and GitHub would go by it.
  if (!(await isReviewedBase(ref, pull.head.sha, base))) {
    return {
      error: `the base branch is ${base} now, and its review has not begun; call again in a minute`,
    }
  }
  const [rules, commits] = await Promise.all([
    baseRules(octokit, ref, base),
    octokit
      .request('GET /repos/{owner}/{repo}/commits', {
        owner: ref.owner,
        repo: ref.repo,
        sha: base,
        per_page: HISTORY_DEPTH,
      })
      .then(({ data }) => data.map((c) => ({ parents: c.parents, message: c.commit.message })))
      .catch(() => []),
  ])
  if (rules.hasQueue && !body.isAuto) return { error: QUEUE_ONLY }
  const choice = pickMergeMethod({
    repoAllows: {
      merge: repo.allow_merge_commit,
      squash: repo.allow_squash_merge,
      rebase: repo.allow_rebase_merge,
    },
    rulesetAllows: rules.allowed,
    requested: body.method,
    history: historyOf(commits),
  })
  if ('error' in choice) return choice
  const { method } = choice

  if (body.isAuto) {
    if (pull.state !== 'open' || pull.draft)
      return { error: 'the pull request is not open, or is a draft' }
    if (repo.allow_auto_merge === false) return { error: 'auto-merge is off in this repository' }
    if (!rules.requiredChecks.includes(CHECK_NAME))
      return {
        error: `the base branch does not require the "${CHECK_NAME}" check, so auto-merge would not wait for the review; merge once it is mergeable`,
      }
    try {
      // Bound to the head studio checked when it knows one: a newer push needs its own call.
      await enableAutoMerge(octokit, pull.node_id, method, body.head ?? pull.head.sha)
      logger.info({ ...ref, method }, 'auto-merge enabled for a coding agent')
      return { isAutoMerge: true, method }
    } catch (error) {
      return refusalOf('auto-merge', error)
    }
  }

  const blocked = blockedReason(
    {
      state: pull.state,
      isDraft: pull.draft ?? false,
      mergeable: pull.mergeable,
      mergeableState: pull.mergeable_state,
      headSha: pull.head.sha,
    },
    body.head,
  )
  if (blocked) return { error: blocked }
  const objection = await objectionTo(ref, pull.head.sha)
  if (objection) return { error: objection }
  try {
    const { data } = await octokit.request('PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge', {
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.prNumber,
      merge_method: method,
      sha: pull.head.sha,
    })
    logger.info({ ...ref, method, sha: data.sha }, 'merged for a coding agent')
    return { merged: true, method, sha: data.sha }
  } catch (error) {
    // When GitHub's answer gets lost, Octokit asks again, and a merged pull request is refused.
    const sha = await mergeCommitOf(octokit, ref)
    if (!sha) {
      if (QUEUE_REFUSAL.test(messageOf(error))) return { error: QUEUE_ONLY }
      return refusalOf('the merge', error)
    }
    logger.info({ ...ref, method, sha }, 'merged for a coding agent, though GitHub did not say so')
    return { merged: true, method, sha }
  }
}
