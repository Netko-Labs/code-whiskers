import type { Review } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import type { PrRef } from '../github'
import type { CheckCompletion } from '../types'

/** `isRefused`: GitHub was asked and did not take it, for a reason that passes. */
export type LastWord = {
  ref: PrRef
  review: Review
  done: CheckCompletion
  isRefused: boolean
}

type ListedRuns = Awaited<ReturnType<Octokit['rest']['checks']['listForRef']>>

/** One of our runs on a commit; its `external_id` is the number of the pull request it is about. */
export type CheckRun = Pick<
  ListedRuns['data']['check_runs'][number],
  'head_sha' | 'external_id' | 'status' | 'conclusion' | 'details_url' | 'output'
> & { id: number | bigint }
