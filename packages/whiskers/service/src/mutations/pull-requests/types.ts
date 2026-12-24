import type { PullRequest } from '@code-whiskers/whiskers-domain'

/**
 * What GitHub says about a pull request, true as of `updatedAt` on GitHub's own clock. The
 * installation is null when the source does not name one.
 */
export type PullRequestFacts = Omit<PullRequest, 'id' | 'syncedAt'>

export type RecordedPullRequest = {
  pull: PullRequest
  /** Until now we knew it against another base branch: its commits are another diff. */
  isNewBase: boolean
}
