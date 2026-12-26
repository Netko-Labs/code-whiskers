import type { PullRequest, Review } from '@code-whiskers/whiskers-domain'

/**
 * A pull request as review rows name it. Without GitHub's id of its repository it is the one that
 * has the name now.
 */
export type ReviewedPull = Pick<Review, 'owner' | 'repo' | 'prNumber'> &
  Partial<Pick<Review, 'repositoryId'>>

export type RepositoryName = Pick<PullRequest, 'owner' | 'repo'>
