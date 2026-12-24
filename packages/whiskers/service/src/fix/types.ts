import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import type { BotRequest, ThreadRoot } from '../review/github'

export type FixRequest = Pick<BotRequest, 'author' | 'body'>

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
