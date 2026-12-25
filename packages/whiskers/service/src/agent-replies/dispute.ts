import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { keepRuling } from '../mutations'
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
import { createDrafts } from '../shared/drafts'
import { PULL_REQUEST_CLOSED } from './constants'
import type { AgentRequest, DisputeAtHead } from './types'
import { renderRuling, whyNotChecked } from './utils'

const rule = createDrafts(({ ref, headSha, dispute }: DisputeAtHead) =>
  ruleOnDispute(ref, headSha, dispute),
)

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
  const refusal = whyNotChecked(thread, round)
  if (refusal) {
    await say(refusal)
    return
  }
  const head = await fetchPrHead(ref)
  if (head.state !== 'open') {
    await say(PULL_REQUEST_CLOSED)
    return
  }

  const { id, comment, line } = thread
  const dispute = {
    finding: { ...finding, line: line ?? finding.line },
    comment: comment ?? finding.title,
    agent,
    message,
  }
  await rule({ ref, headSha: head.sha, dispute }, async (ruled) => {
    const answer = renderRuling(ref, request, ruled)
    if (ruled.outcome === 'unproven') return await say(answer)
    if (ruled.outcome === 'withdrawn') {
      await answerThread(ref, id, answer, 'resolve')
    } else {
      await keepRuling(ref, finding.id, ruled.reason)
      await say(answer)
    }
    await applyDecision(ref)
  })
}
