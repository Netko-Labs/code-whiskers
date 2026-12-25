import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import type { BotRequest, ThreadRoot } from '../review/github'

export type FixRequest = Pick<BotRequest, 'author' | 'body'>

/** What the model is told: who it is, and what to fix. */
export type FixPrompt = {
  system: string
  prompt: string
}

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
  changes: string
  request: FixRequest
}
