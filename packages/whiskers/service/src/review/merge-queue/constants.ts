import type { Review } from '@code-whiskers/whiskers-domain'

/**
 * `refs/heads/gh-readonly-queue/<base>/pr-<number>-<sha>`: each place in a queue has a branch, named
 * after the pull request that is last on it. A base branch may have slashes of its own.
 */
export const QUEUE_BRANCH = /^(?:refs\/heads\/)?gh-readonly-queue\/.+\/pr-(\d+)-[0-9a-f]+$/

/** Why a pull request that was sent to review has no verdict that counts, by its newest review. */
export const WITHOUT_VERDICT: Record<Review['status'], string> = {
  pending: 'its review has not ended',
  running: 'its review has not ended',
  failed: 'its last review broke',
  superseded: 'its last review was dropped',
  completed: 'it has changed since its last review',
}
