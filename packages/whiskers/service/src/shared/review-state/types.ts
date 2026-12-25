import type { PullRequest, Review } from '@code-whiskers/whiskers-domain'

/** A pull request as review rows name it. */
export type ReviewedPull = Pick<Review, 'owner' | 'repo' | 'prNumber'>

export type RepositoryName = Pick<PullRequest, 'owner' | 'repo'>
