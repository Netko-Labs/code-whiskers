import type { AgentReplyBody, ContractFinding } from '@code-whiskers/whiskers-domain'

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
