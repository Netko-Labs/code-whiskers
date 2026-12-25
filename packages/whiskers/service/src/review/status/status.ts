import type { LoopState, LoopStatus, Review } from '@code-whiskers/whiskers-domain'
import {
  countOpenLayersBelow,
  getNewestAttempt,
  getPullRequestContract,
  getStandingReview,
  type NewestAttempt,
} from '../../queries'
import { isSameBase } from '../../shared/review-state'
import { nameOfPull, type PrRef } from '../github'
import { isRepositoryWatched } from '../watching'
import { anotherReviewOf } from './another'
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
 * The review of the newest push, if its verdict is about the base branch of now. The newest review is
 * of another commit after a push back to an earlier one: the verdict that commit has stands if the
 * push between them was never reviewed, and nothing reviews it again then.
 */
async function reviewOf(
  ref: PrRef,
  { attempt, pull }: NewestAttempt,
  sha: string | undefined,
): Promise<Review | null> {
  if (!attempt) return null
  if (sha && !isSameCommit(attempt.headSha, sha)) return await getStandingReview(ref, sha)
  const isOutdated = attempt.status === 'completed' && !isSameBase(attempt.baseRef, pull?.baseRef)
  return isOutdated ? null : attempt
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
  const isLost = isDropped || current?.status === 'failed'
  if (current && !isLost) return STATE_OF_STATUS[current.status]
  if (!(await source.isWatched(ref))) return 'paused'
  return isLost ? 'failed' : 'none'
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
  const [current, contract, openLayersBelow] = await Promise.all([
    reviewOf(ref, known, newest),
    getPullRequestContract(owner, repo, asked.prNumber, newest),
    countOpenLayersBelow(pull),
  ])
  const state = await stateOf(ref, push, current, source)
  return {
    ref,
    attempt,
    contract,
    status: {
      pr: nameOfPull(ref),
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
      incomplete: contract?.incomplete ?? null,
      openLayersBelow,
      remarks: contract?.remarks ?? [],
    },
  }
}

/** Where the newest push of a pull request stands, and what the last finished review said. */
export async function loopStatus(ref: PrRef, sha?: string): Promise<LoopStatus> {
  const reading = await readLoop(ref, LIVE_SOURCE, sha)
  const another = await anotherReviewOf(reading, LIVE_SOURCE)
  return { ...reading.status, mayAskAgain: 'scope' in another }
}
