import type { Review } from '@code-whiskers/whiskers-domain'

/** The commit a review is about, and what the console shows of it before the review has started. */
export type ReviewPush = Pick<Review, 'owner' | 'repo' | 'prNumber' | 'headSha'> &
  Partial<
    Pick<
      Review,
      'repositoryId' | 'installationId' | 'headRef' | 'title' | 'author' | 'additions' | 'deletions'
    >
  >

export type AdmissionOptions = {
  /** Read the whole diff, even when this push was already reviewed. */
  isForced?: boolean
  /** The push is the same but what it is compared with changed: a running review no longer counts. */
  isReplacing?: boolean
}

/** `outdated`: the push is not the head of an open pull request, so nothing was queued. */
export type ReviewAdmission =
  | { outcome: 'admitted' | 'waiting' | 'running' | 'reviewed'; review: Review }
  | { outcome: 'outdated' }

/** `exhausted`: this push stopped the worker too often to be tried again. */
export type RestartOutcome = 'restarted' | 'outdated' | 'exhausted' | 'finished'

/** What a review used, null or absent where the provider did not say. */
export type ReviewUsage = Partial<
  Pick<
    Review,
    | 'inputTokens'
    | 'cachedInputTokens'
    | 'outputTokens'
    | 'reasoningTokens'
    | 'turns'
    | 'costUsd'
    | 'verifyModel'
  >
>
