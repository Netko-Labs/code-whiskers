import type { AgentReplyBody, ContractFinding } from '@code-whiskers/whiskers-domain'
import type { RequestKind } from '../mentions'
import type { Asked, Dispute, PrRef } from '../review'

/**
 * A coding agent's reply that waits for an answer: what it says of which finding, the comment
 * that opened the finding's thread, the reply's own, and the round the finding stands in.
 */
export type AgentRequest = Pick<AgentReplyBody, 'agent' | 'message'> & {
  kind: Exclude<AgentReplyBody['kind'], 'fixed'>
  finding: ContractFinding
  threadId: number
  replyId: number | null
  round: number
}

/** Where an agent is told that its request came to nothing; the mark counts it as a try. */
export type Unanswered = {
  asked: Asked
  command: RequestKind
  marker: string
}

/** All that decides a ruling: the same objection to the same code gets the same one. */
export type DisputeAtHead = {
  ref: PrRef
  headSha: string
  dispute: Dispute
}
