import type { Review } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import type { PrRef } from '../github'
import type { CheckCompletion } from '../types'

/** What a check is to say, where only GitHub knows which of two it is. */
export type Ending = () => Promise<CheckCompletion>

/** `isRefused`: GitHub was asked and did not take it, for a reason that passes. */
export type LastWord = {
  ref: PrRef
  review: Review
  ending: Ending
  isRefused: boolean
}

type ListedRuns = Awaited<ReturnType<Octokit['rest']['checks']['listForRef']>>

/** Whom a run is about; null on a commit that names no pull request. */
export type CheckSubject = Omit<PrRef, 'prNumber'> & { prNumber: number | null }

/** One of our runs on a commit; its `external_id` is the number of the pull request it is about. */
export type CheckRun = Pick<
  ListedRuns['data']['check_runs'][number],
  'head_sha' | 'external_id' | 'status' | 'conclusion' | 'completed_at' | 'details_url' | 'output'
> & { id: number | bigint }

/** The last run about each other open pull request with a head; `isHere`: ours is one of them too. */
export type SharedHead = { others: CheckRun[]; isHere: boolean }
