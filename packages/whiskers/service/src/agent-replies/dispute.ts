import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  answerThread,
  applyDecision,
  commentIdOf,
  fetchBotThreads,
  fetchPrHead,
  isAnswered,
  type PrRef,
  replyToReviewComment,
  ruleOnDispute,
} from '../review'
import { PULL_REQUEST_CLOSED } from './constants'
import type { AgentRequest } from './types'
import { renderRuling, whyNotChecked } from './utils'

/**
 * Checks a finding a coding agent calls wrong against the code, once a round, and withdraws one that
 * does not hold. That leaves no don't-flag note: only people decide what is never raised again.
 */
export async function settleDispute(ref: PrRef, request: AgentRequest): Promise<void> {
  const { finding, threadId, round, agent, message } = request
  const say = (body: string) => replyToReviewComment(ref, threadId, body)

  const threads = await fetchBotThreads(ref, whiskersEnvConfig.github.botHandle)
  const thread = threads.find(({ url }) => commentIdOf(url) === String(threadId))
  if (!thread?.id) throw new Error(`the thread of ${finding.id} is not listed`)
  if (isAnswered(thread)) {
    await applyDecision(ref)
    return
  }
  const refusal = whyNotChecked(thread.rulings ?? [], round)
  if (refusal) {
    await say(refusal)
    return
  }
  const head = await fetchPrHead(ref)
  if (head.state !== 'open') {
    await say(PULL_REQUEST_CLOSED)
    return
  }

  const ruled = await ruleOnDispute(ref, head.sha, {
    finding: { ...finding, line: thread.line ?? finding.line },
    comment: thread.comment ?? finding.title,
    agent,
    message,
  })
  const answer = renderRuling(ref, request, ruled)
  if (ruled.outcome !== 'withdrawn') {
    await say(answer)
    return
  }
  await answerThread(ref, thread.id, answer, 'resolve')
  await applyDecision(ref)
}
