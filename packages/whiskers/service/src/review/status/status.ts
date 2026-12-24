import type { LoopState, LoopStatus, Review } from '@code-whiskers/whiskers-domain'
import {
  getNewestAttempt,
  getPullRequestContract,
  getStandingReview,
  type NewestAttempt,
} from '../../queries'
import type { PrRef } from '../github'
import { isRepositoryWatched } from '../watching'
import { STATE_OF_STATUS, UNEXPLAINED } from './constants'
import { pushOnGithub } from './push'
import type { LoopReading, LoopSource, NewestPush } from './types'
import { isSameCommit } from './utils'

export const LIVE_SOURCE: LoopSource = {
  pushOf: pushOnGithub,
  isWatched: (ref) => isRepositoryWatched(`${ref.owner}/${ref.repo}`),
}

/**
 * What GitHub's webhooks told us is enough, unless they never spoke of this pull request or someone
 * knows a commit they have not mentioned: the caller, or a review that began since. Then GitHub is
 * asked. When it stays silent, the newest push is unknown: the one we were told of may be older.
 */
async function newestPush(
  ref: PrRef,
  { attempt, pull }: NewestAttempt,
  sha: string | undefined,
  source: LoopSource,
): Promise<NewestPush | null> {
  const told =
    pull?.syncedAt && pull.headSha ? { sha: pull.headSha, isOpen: pull.state === 'open' } : null
  const isLater = !!attempt && !!pull?.syncedAt && attempt.createdAt > pull.syncedAt
  const known = [sha, isLater ? attempt.headSha : null]
  if (told && known.every((commit) => !commit || isSameCommit(told.sha, commit))) return told
  return (await source.pushOf(ref, attempt?.createdAt)) ?? (told?.isOpen ? null : told)
}

/**
 * The review of the newest push. The newest review is of another commit after a push back to an
 * earlier one: the verdict that commit has stands if the push between them was never reviewed, and
 * nothing reviews it again then.
 */
async function reviewOf(
  ref: PrRef,
  attempt: Review | null,
  sha: string | undefined,
): Promise<Review | null> {
  if (!attempt || !sha || isSameCommit(attempt.headSha, sha)) return attempt
  return await getStandingReview(ref, sha)
}

async function stateOf(
  ref: PrRef,
  push: NewestPush | null,
  current: Review | null,
  source: LoopSource,
): Promise<LoopState> {
  if (push && !push.isOpen) return 'closed'
  // Closed while its push is still the newest, so no other review is on its way.
  const isDropped = push !== null && current?.status === 'superseded'
  if (current && !isDropped) return STATE_OF_STATUS[current.status]
  if (!(await source.isWatched(ref))) return 'paused'
  return isDropped ? 'failed' : 'none'
}

export async function readLoop(
  asked: PrRef,
  source: LoopSource,
  sha?: string,
): Promise<LoopReading> {
  const known = await getNewestAttempt(asked.owner, asked.repo, asked.prNumber)
  const { attempt, pull } = known
  const { owner, repo } = attempt ?? pull ?? asked
  const ref: PrRef = { owner, repo, prNumber: asked.prNumber }
  const push = await newestPush(ref, known, sha, source)
  const newest = push?.sha ?? sha
  const [current, contract] = await Promise.all([
    reviewOf(ref, attempt, newest),
    getPullRequestContract(owner, repo, asked.prNumber, newest),
  ])
  const state = await stateOf(ref, push, current, source)
  return {
    ref,
    attempt,
    status: {
      pr: `${owner}/${repo}#${asked.prNumber}`,
      state,
      head: push?.sha ?? current?.headSha ?? null,
      startedAt: current?.createdAt ?? null,
      endedAt: current?.completedAt ?? null,
      error: state === 'failed' ? current?.summary || UNEXPLAINED : null,
      reviewedHead: contract?.head ?? null,
      verdict: contract?.verdict ?? null,
      round: contract?.round ?? null,
      blockers: contract?.blockers.length ?? 0,
      suggestions: contract?.suggestions.length ?? 0,
    },
  }
}

/** Where the newest push of a pull request stands, and what the last finished review said. */
export async function loopStatus(ref: PrRef, sha?: string): Promise<LoopStatus> {
  return (await readLoop(ref, LIVE_SOURCE, sha)).status
}
