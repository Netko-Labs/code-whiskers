import type { BotRequest, GithubActor, ReviewComment } from '../review'
import type { MentionCommand } from '../shared/bot'

/** A comment that names the bot. `comment` is null in the pull request's conversation. */
export type Mention = {
  by: GithubActor & { login: string }
  body: string
  comment: ReviewComment | null
}

/** The comment that gets the reaction which says the mention was heard. */
export type MentionSource = {
  commentId: number | null
  isReviewComment: boolean
}

/**
 * A finding somebody dismissed on GitHub, and whether studio recorded it and GitHub closed its
 * thread. `marker` is hidden in what the bot answers.
 */
export type Dismissal = {
  request: BotRequest
  marker: string
  isRecorded: boolean
  isResolved: boolean
}

/** What can come to nothing: a mention, or the check a coding agent's objection asks for. */
export type RequestKind = MentionCommand | 'ruling'

export type FailureKind =
  | 'slow'
  | 'busy'
  | 'key'
  | 'credit'
  | 'refused'
  | 'unreadable'
  | 'github_down'
  | 'github_refused'
  | 'unknown'
