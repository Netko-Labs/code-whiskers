import type { PullRequest, Review } from '@code-whiskers/whiskers-domain'
import type { db } from '@code-whiskers/whiskers-repository'

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** A pull request as review rows name it. */
export type ReviewedPull = Pick<Review, 'owner' | 'repo' | 'prNumber'>

export type RepositoryName = Pick<PullRequest, 'owner' | 'repo'>
