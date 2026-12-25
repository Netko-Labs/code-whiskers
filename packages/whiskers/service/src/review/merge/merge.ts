import { createLogger } from '@code-whiskers/logger'
import type { AgentMergeBody } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import { isReviewedBase } from '../../queries'
import { httpStatusOf, messageOf } from '../../shared/errors'
import { CHECK_NAME } from '../constants'
import { nameOfPull, octokitFor, type PrRef, stackOf } from '../github'
import { isTransient } from '../retry'
import { unreadReason } from './auto-merge'
import { objectionTo } from './cleared'
import {
  GRAPHQL_METHOD,
  HISTORY_DEPTH,
  MERGE_ANSWER_MS,
  QUEUE_REFUSAL,
  WITH_LAYERS_BELOW,
} from './constants'
import { askPull, mergeablePull, mergeCommitOf } from './pull'
import { mergeTogether } from './together'
import type { AutoMerge, BaseRules, MergeMethod, MergeOutcome } from './types'
import { askTwice, blockedReason, historyOf, pickMergeMethod } from './utils'

const logger = createLogger('whiskers-merge')

/**
 * The base branch's active rules: allowed merge methods and required checks, rulesets and classic.
 * `onSilence` stands in for what GitHub does not say.
 */
export async function baseRules(
  octokit: Octokit,
  ref: PrRef,
  branch: string,
  onSilence: (error: unknown) => never[] = () => [],
): Promise<BaseRules> {
  const [rules, protection] = await Promise.all([
    octokit
      .request('GET /repos/{owner}/{repo}/rules/branches/{branch}', {
        owner: ref.owner,
        repo: ref.repo,
        branch,
        per_page: 100,
      })
      .then(({ data }) => data)
      .catch(onSilence),
    octokit
      .request('GET /repos/{owner}/{repo}/branches/{branch}', {
        owner: ref.owner,
        repo: ref.repo,
        branch,
      })
      .then(({ data }) => data.protection?.required_status_checks?.contexts ?? [])
      .catch(onSilence),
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
  { nodeId, method, head, isLayer }: AutoMerge,
): Promise<void> {
  // Only GitHub's newer versions know the field, and they are the ones with stacks.
  const withLayersBelow = isLayer ? ', includeStack: true' : ''
  await octokit.graphql(
    `mutation ($id: ID!, $mergeMethod: PullRequestMergeMethod!, $head: GitObjectID) {
      enablePullRequestAutoMerge(
        input: { pullRequestId: $id, mergeMethod: $mergeMethod, expectedHeadOid: $head${withLayersBelow} }
      ) { clientMutationId }
    }`,
    // Octokit sends no question with a variable called `method`.
    { id: nodeId, mergeMethod: GRAPHQL_METHOD[method], head },
  )
}

/**
 * Merges a pull request studio already cleared (key scope, agent merge on, readiness), with the
 * method the repository allows. Never bypasses anything: GitHub's own mergeability, the head sha
 * and every ruleset still decide. `isAuto` turns on GitHub's auto-merge instead, only where the
 * reviewer's check is a required one, so GitHub itself waits for the review. A layer of a stack takes
 * every open one below it along, and a branch with a merge queue gets it from there.
 */
export async function mergePullRequest(body: AgentMergeBody): Promise<MergeOutcome> {
  const until = Date.now() + MERGE_ANSWER_MS
  const { pr: ref } = body
  const octokit = await octokitFor(ref.owner, ref.repo)
  const [{ data: repo }, pull] = await Promise.all([
    octokit.request('GET /repos/{owner}/{repo}', { owner: ref.owner, repo: ref.repo }),
    askPull(octokit, ref),
  ])
  const base = pull.base.ref
  // On the commit there is still the green check of the old diff, and GitHub would go by it.
  if (!(await isReviewedBase(ref, pull.head.sha, base))) {
    return {
      error: `the base branch is ${base} now, and its review has not begun; call again in a minute`,
    }
  }
  const stack = stackOf(pull)
  // A layer's own base is the branch of the one below: it has no rules, and nothing was merged there.
  const target = stack?.base.ref ?? base
  const [rules, commits] = await Promise.all([
    baseRules(octokit, ref, target),
    octokit
      .request('GET /repos/{owner}/{repo}/commits', {
        owner: ref.owner,
        repo: ref.repo,
        sha: target,
        per_page: HISTORY_DEPTH,
      })
      .then(({ data }) => data.map((c) => ({ parents: c.parents, message: c.commit.message })))
      .catch(() => []),
  ])
  const { hasQueue } = rules
  // What an earlier call set off went on without it, and is done by now.
  if (pull.merged && (stack || hasQueue)) {
    return { merged: true, sha: pull.merge_commit_sha, pullRequests: [nameOfPull(ref)] }
  }
  const blocked = blockedReason({ ...mergeablePull(pull), hasQueue }, body.head)
  const order = { stack, hasQueue, head: pull.head.sha, until }
  if (hasQueue && !body.isAuto) {
    return blocked ? { error: blocked } : await mergeTogether(octokit, ref, order)
  }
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
        error: `${stack ? `${target}, where the stack goes,` : 'the base branch'} does not require the "${CHECK_NAME}" check, so auto-merge would not wait for the review; merge once it is mergeable`,
      }
    const unread = await unreadReason(ref, pull.head.sha, stack)
    if (unread) return { error: unread }
    try {
      // Bound to the head studio checked when it knows one: a newer push needs its own call.
      await enableAutoMerge(octokit, {
        nodeId: pull.node_id,
        method,
        head: body.head ?? pull.head.sha,
        isLayer: stack !== null,
      })
      logger.info({ ...ref, method, stack: stack?.number }, 'auto-merge enabled for a coding agent')
      return { isAutoMerge: true, method, ...(stack && { note: WITH_LAYERS_BELOW }) }
    } catch (error) {
      return refusalOf('auto-merge', error)
    }
  }

  if (blocked) return { error: blocked }
  if (stack) return await mergeTogether(octokit, ref, { ...order, method })
  const objection = await objectionTo(ref, pull.head.sha)
  if (objection) return { error: objection }
  try {
    const { data } = await askTwice(() =>
      octokit.request('PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge', {
        owner: ref.owner,
        repo: ref.repo,
        pull_number: ref.prNumber,
        merge_method: method,
        sha: pull.head.sha,
        request: { retries: 0 },
      }),
    )
    logger.info({ ...ref, method, sha: data.sha }, 'merged for a coding agent')
    return { merged: true, method, sha: data.sha }
  } catch (error) {
    // When GitHub's answer gets lost, we ask again, and a merged pull request is refused.
    const sha = await mergeCommitOf(octokit, ref)
    if (!sha) {
      if (QUEUE_REFUSAL.test(messageOf(error))) {
        return await mergeTogether(octokit, ref, { ...order, hasQueue: true })
      }
      return refusalOf('the merge', error)
    }
    logger.info({ ...ref, method, sha }, 'merged for a coding agent, though GitHub did not say so')
    return { merged: true, method, sha }
  }
}
