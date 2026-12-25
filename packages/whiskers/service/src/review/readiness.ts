import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import {
  getLoopHistory,
  getPullRequestContract,
  hasStandingVerdict,
  isReviewedBase,
} from '../queries'
import { httpStatusOf, messageOf } from '../shared/errors'
import { CHECK_NAME, CI_BEGINS_WITHIN_MS, GITHUB_ANSWER_MS, MAX_CI_LOOK_BACK } from './constants'
import { octokitFor, type PrRef } from './github'
import { inTime } from './in-time'
import type { CiReport, CommitStatuses, LoopReadiness, PullState } from './types'

const logger = createLogger('whiskers-merge')
const PASSED_RUN = new Set(['success', 'neutral', 'skipped'])
const FAILED_STATUS = new Set(['failure', 'error'])
/** How GitHub turns down an App without "Commit statuses: read". */
const UNREADABLE = new Set([403, 404])

/** The newest status of every context on a commit, or null when the App may not read them. */
async function statusesOf(
  octokit: Octokit,
  ref: PrRef,
  headSha: string,
): Promise<CommitStatuses | null> {
  try {
    const { data } = await octokit.request('GET /repos/{owner}/{repo}/commits/{ref}/status', {
      owner: ref.owner,
      repo: ref.repo,
      ref: headSha,
      per_page: 100,
    })
    // GitHub calls a commit without a single status "pending", and it would stay so for ever.
    return { state: data.total_count === 0 ? 'none' : data.state, statuses: data.statuses }
  } catch (error) {
    if (UNREADABLE.has(httpStatusOf(error) ?? 0)) return null
    throw error
  }
}

/**
 * Everyone else's CI on the head commit: its check runs and its commit statuses. The reviewer's own
 * check is left out, its verdict is counted separately.
 */
export async function ciOf(
  octokit: Octokit,
  ref: PrRef,
  head: { sha: string; mergeableState: string },
): Promise<CiReport> {
  const [runs, combined] = await Promise.all([
    octokit.paginate('GET /repos/{owner}/{repo}/commits/{ref}/check-runs', {
      owner: ref.owner,
      repo: ref.repo,
      ref: head.sha,
      per_page: 100,
    }),
    statusesOf(octokit, ref, head.sha),
  ])
  const others = runs.filter((run) => run.name !== CHECK_NAME)
  const statuses = combined?.statuses ?? []
  const hasPassed = (run: { conclusion: string | null }) => PASSED_RUN.has(run.conclusion ?? '')
  const failing = [
    ...others.filter((run) => run.status === 'completed' && !hasPassed(run)).map((run) => run.name),
    ...statuses.filter((one) => FAILED_STATUS.has(one.state)).map((one) => one.context),
  ]
  const pending = [
    ...others.filter((run) => run.status !== 'completed').map((run) => run.name),
    ...statuses.filter((one) => one.state === 'pending').map((one) => one.context),
  ]
  const names = [...others.map((run) => run.name), ...statuses.map((one) => one.context)]
  const found = { names, failing, pending, canReadStatuses: combined !== null }
  // The combined state speaks for contexts past the first hundred too.
  if (failing.length > 0 || FAILED_STATUS.has(combined?.state ?? '')) {
    return { state: 'failing', ...found }
  }
  if (pending.length > 0 || combined?.state === 'pending') return { state: 'pending', ...found }
  // "unstable" while every check run is fine leaves only a commit status we may not read.
  if (!combined && head.mergeableState === 'unstable' && runs.every(hasPassed)) {
    return { state: 'unknown', ...found }
  }
  return { state: names.length > 0 ? 'green' : 'none', ...found }
}

/** CI on the last commit before `head` where any ran. Docs that passed unread say nothing of the code. */
async function ciBefore(
  octokit: Octokit,
  ref: PrRef,
  head: string,
  rounds: Review[],
): Promise<{ sha: string; ci: CiReport } | undefined> {
  const since = rounds.findIndex(({ headSha }) => headSha === head)
  const read = rounds.slice(0, since).filter(({ diffScope }) => diffScope !== 'docs')
  const shas = new Set(read.map(({ headSha }) => headSha).reverse())
  for (const sha of [...shas].slice(0, MAX_CI_LOOK_BACK)) {
    const ci = await ciOf(octokit, ref, { sha, mergeableState: 'clean' })
    if (ci.state !== 'none') return { sha, ci }
  }
}

/**
 * CI on the newest push, once it had the time to begin. Where nothing ran on it, or on docs alone
 * only a quick check, what failed or still runs on the code before it counts, named with that commit.
 */
async function ciOfPush(
  octokit: Octokit,
  ref: PrRef,
  head: { sha: string; mergeableState: string },
  rounds: Review[],
): Promise<CiReport> {
  const own = await ciOf(octokit, ref, head)
  const onHead = rounds.filter(({ headSha }) => headSha === head.sha)
  const isDocs = onHead.some(({ diffScope }) => diffScope === 'docs')
  if (own.state !== 'none' && !(isDocs && own.state === 'green')) return own
  // Docs have their verdict at once, when only the quickest checks have begun on them.
  const since = onHead[0]?.createdAt.getTime() ?? Date.now()
  if (Date.now() - since < CI_BEGINS_WITHIN_MS) return { ...own, state: 'pending' }
  const before = await ciBefore(octokit, ref, head.sha, rounds)
  if (!before) return own
  const notRun = (names: string[]) =>
    names
      .filter((name) => !own.names.includes(name))
      .map((name) => `${name} on ${before.sha.slice(0, 7)}`)
  const [failing, pending] = [notRun(before.ci.failing), notRun(before.ci.pending)]
  if (failing.length > 0) return { ...own, state: 'failing', failing }
  return pending.length > 0 ? { ...own, state: 'pending', pending } : own
}

function pullStateOf(pull: { state: string; draft?: boolean; merged: boolean }): PullState {
  if (pull.merged) return 'merged'
  if (pull.state !== 'open') return 'closed'
  return pull.draft ? 'draft' : 'open'
}

async function seenOnGithub(ref: PrRef, rounds: Review[]) {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data: pull } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
    owner: ref.owner,
    repo: ref.repo,
    pull_number: ref.prNumber,
  })
  const head = { sha: pull.head.sha, mergeableState: pull.mergeable_state }
  return { pull, ci: await ciOfPush(octokit, ref, head, rounds) }
}

/**
 * Can this pull request be merged right now, as far as the loop knows: whether the current head is
 * reviewed, the verdict, and CI on that head. Whether an agent may merge is studio's call. A verdict
 * that was to be replaced clears nothing, also when the review meant to replace it broke.
 * `null` before the first finished review; an `error` when GitHub does not say.
 */
export async function loopReadiness(
  ref: PrRef,
  waitMs = GITHUB_ANSWER_MS,
): Promise<LoopReadiness | { error: string } | null> {
  const { owner, repo, prNumber } = ref
  const latest = await getPullRequestContract(owner, repo, prNumber)
  if (!latest) return null
  const { reviews: rounds } = await getLoopHistory(owner, repo, prNumber)
  const seen = await inTime(seenOnGithub(ref, rounds), waitMs).catch((error: unknown) => {
    logger.warn({ ...ref, err: error }, 'GitHub did not say whether a pull request can merge')
    return { error: `GitHub did not say whether it can be merged (${messageOf(error)})` }
  })
  if ('error' in seen) return seen
  const { pull, ci } = seen
  const contract = (await getPullRequestContract(owner, repo, prNumber, pull.head.sha)) ?? latest
  const isCurrentHead =
    pull.head.sha === contract.head &&
    (await hasStandingVerdict(ref, contract.head)) &&
    (await isReviewedBase(ref, contract.head, pull.base.ref))
  const pullState = pullStateOf(pull)
  return {
    pr: contract.pr,
    head: pull.head.sha,
    reviewedHead: contract.head,
    isCurrentHead,
    verdict: contract.verdict,
    round: contract.round,
    incomplete: contract.incomplete ?? null,
    ci: ci.state,
    failingChecks: ci.failing,
    pendingChecks: ci.pending,
    canReadStatuses: ci.canReadStatuses,
    pullState,
    isOpen: pullState === 'open',
    isReady:
      isCurrentHead &&
      contract.verdict === 'mergeable' &&
      (ci.state === 'green' || ci.state === 'none') &&
      pullState === 'open',
  }
}
