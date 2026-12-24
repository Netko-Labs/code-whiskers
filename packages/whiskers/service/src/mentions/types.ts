import type { MentionCommand } from '../shared/bot'

export type MentionSource = {
  commentId: number | null
  isReviewComment: boolean
}

/** `marker` rides hidden in the answer; `isAgent`: a coding agent asks, through studio's MCP. */
export type AnswerOptions = {
  marker?: string
  isAgent?: boolean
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
