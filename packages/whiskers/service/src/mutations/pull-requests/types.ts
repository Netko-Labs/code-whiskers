import type { PullRequest } from '@code-whiskers/whiskers-domain'
import type { RepositoryName } from '../../shared/review-state'
import type { ReviewAdmission } from '../reviews'

/**
 * What GitHub says about a pull request, true as of `updatedAt` on GitHub's own clock. The
 * installation is null when the source does not name one.
 */
export type PullRequestFacts = Omit<PullRequest, 'id' | 'syncedAt' | 'stackDueAt'>

/** A repository, by GitHub's id, that goes by another name than the one we have for it. */
export type RepositoryMove = {
  id: number
  from: RepositoryName
  to: RepositoryName
  /** The App's in the account that has it now; null where it is not installed there. */
  installationId: number | null
}

export type RecordedPullRequest = {
  pull: PullRequest
  /** Until now we knew it against another base branch: its commits are another diff. */
  isNewBase: boolean
  /** It is open in a stack we had not heard it was in. */
  isNewStack: boolean
  /** The review of that diff, already in the queue; null when there was no other to replace. */
  replacement: ReviewAdmission | null
  /** The commit it was the open head of until now: another one was pushed, or it was closed. */
  leftHead: string | null
}
