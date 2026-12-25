import type { LoopState, Review } from '@code-whiskers/whiskers-domain'

/** Everyone waiting on one pull request shares GitHub's answer for this long. */
export const PUSH_CACHE_MS = 15_000
/** Studio hangs up on a status after ten seconds, and the watch setting may take five of them. */
export const PUSH_ANSWER_MS = 4_000

export const UNEXPLAINED = 'the review failed without saying why'

/** Reviews of one push before an agent has to leave it to a person: each one costs. */
export const MAX_ATTEMPTS = 3

export const STATE_OF_STATUS: Record<Review['status'], LoopState> = {
  pending: 'queued',
  running: 'running',
  completed: 'completed',
  failed: 'failed',
  superseded: 'superseded',
}

export const HANDED_OVER =
  'The review handed this pull request to a person, who can ask for another one on GitHub'

/** Why asking for a review does nothing, unless the last one failed or left something unanswered. */
export const NOT_NEEDED: Record<Exclude<LoopState, 'failed'>, string> = {
  none: 'No review of the newest push has failed: a push starts its review by itself, within seconds. If none began, a person can ask for it on the pull request',
  queued: 'The newest push is already waiting for its review',
  running: 'The newest push is being reviewed right now',
  completed: 'The newest push is already reviewed; the next push gets the next round',
  superseded: 'A newer push replaced this one and gets a review of its own',
  paused: 'Reviews are paused for this repository; a person resumes them in CodeWhiskers',
  closed: 'The pull request is closed',
}
