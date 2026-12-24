import type { PullRequest, Review } from '@code-whiskers/whiskers-domain'

/** The newest review row of a pull request, whatever became of it, and GitHub's side of it. */
export type NewestAttempt = {
  attempt: Review | null
  pull: PullRequest | null
}

/** `reviewedAt` is when the reviewer last had its say there, or last began to. */
export type WatchedPullRequest = {
  owner: string
  repo: string
  prNumber: number
  isOpen: boolean
  reviewedAt: Date
}
