import type { PullRequest, Review } from '@code-whiskers/whiskers-domain'

/** The newest review row of a pull request, whatever became of it, and GitHub's side of it. */
export type NewestAttempt = {
  attempt: Review | null
  pull: PullRequest | null
}
