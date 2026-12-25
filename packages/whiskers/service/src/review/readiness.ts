import { createLogger } from '@code-whiskers/logger'
import type { Octokit } from 'octokit'
import { getPullRequestContract, hasStandingVerdict, isReviewedBase } from '../queries'
import { CHECK_NAME, GITHUB_ANSWER_MS } from './constants'
import { octokitFor, type PrRef } from './github'
import { inTime } from './in-time'
import type { CiReport, CommitStatuses, HttpFailure, LoopReadiness, PullState } from './types'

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
    if (UNREADABLE.has((error as HttpFailure).status ?? 0)) return null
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
  const found = { failing, pending, canReadStatuses: combined !== null }
  // The combined state speaks for contexts past the first hundred too.
  if (failing.length > 0 || FAILED_STATUS.has(combined?.state ?? '')) {
    return { state: 'failing', ...found }
  }
  if (pending.length > 0 || combined?.state === 'pending') return { state: 'pending', ...found }
  // "unstable" while every check run is fine leaves only a commit status we may not read.
  if (!combined && head.mergeableState === 'unstable' && runs.every(hasPassed)) {
    return { state: 'unknown', ...found }
  }
  return { state: others.length + statuses.length > 0 ? 'green' : 'none', ...found }
}

function pullStateOf(pull: { state: string; draft?: boolean; merged: boolean }): PullState {
  if (pull.merged) return 'merged'
  if (pull.state !== 'open') return 'closed'
  return pull.draft ? 'draft' : 'open'
}

async function seenOnGithub(ref: PrRef) {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data: pull } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
    owner: ref.owner,
    repo: ref.repo,
    pull_number: ref.prNumber,
  })
  const head = { sha: pull.head.sha, mergeableState: pull.mergeable_state }
  return { pull, ci: await ciOf(octokit, ref, head) }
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
  const seen = await inTime(seenOnGithub(ref), waitMs).catch((error: unknown) => {
    const reason = error instanceof Error ? error.message : String(error)
    logger.warn({ ...ref, err: reason }, 'GitHub did not say whether a pull request can merge')
    return { error: `GitHub did not say whether it can be merged (${reason})` }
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
