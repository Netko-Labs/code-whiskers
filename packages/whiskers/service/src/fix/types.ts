import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import type { Asked, ThreadRoot } from '../review/github'

/**
 * A request made of the bot. `commentId` is the comment it was made on (null: in the PR's
 * conversation); `path` and the lines are that comment's.
 */
export interface FixTarget extends Asked {
  path: string | null
  startLine: number | null
  line: number | null
  body: string
}

export type FixRequest = Pick<FixTarget, 'author' | 'body'>

/** Lines the suggestion replaces, and the code around them at the head. */
export type SuggestionInput = {
  thread: ThreadRoot
  excerpt: string
  request: FixRequest
}

/** `thread` is what the request is about, `open` what a request for the whole PR is. */
export type ProposalInput = {
  thread: ThreadRoot | null
  open: ContractFinding[]
  diff: string
  request: FixRequest
}
