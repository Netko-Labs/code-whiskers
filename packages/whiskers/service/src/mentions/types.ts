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

/** A finding ignored on GitHub: `note` stands beside the decision, `lesson` goes into memory. */
export type IgnoredFinding = {
  title: string
  note: string
  lesson: string
  actor: string
  saidAt?: string
}

/**
 * A finding somebody dismissed on GitHub, whether studio recorded it and all of the reason, and
 * whether GitHub closed its thread. `marker` is hidden in what the bot answers.
 */
export type Dismissal = {
  request: BotRequest
  marker: string
  isRecorded: boolean
  isResolved: boolean
  isReasonCut: boolean
}

/** What can come to nothing: a mention, or the check a coding agent's objection asks for. */
export type RequestKind = MentionCommand | 'ruling'
