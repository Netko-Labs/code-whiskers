import type { AgentReplyBody } from '@code-whiskers/whiskers-domain'
import { getPullRequestContract } from '../queries'
import { commentIdOf, nameOfPull, renderAgentReply, replyToReviewComment } from '../review'
import { answerAfterReview } from './after-review'

/**
 * Posts a coding agent's words on the finding's thread, labelled as the agent's: they settle nothing
 * by themselves. The answer to an objection or a question takes minutes and is not waited for.
 */
export async function postAgentReply(
  body: AgentReplyBody,
): Promise<{ url: string } | { error: string }> {
  const { pr: ref, id, kind, message, agent } = body
  const contract = await getPullRequestContract(ref.owner, ref.repo, ref.prNumber)
  const finding = [...(contract?.blockers ?? []), ...(contract?.suggestions ?? [])].find(
    (item) => item.id === id,
  )
  if (!contract || !finding) return { error: `no open finding ${id} on ${nameOfPull(ref)}` }
  const threadId = commentIdOf(finding.thread)
  if (!threadId) {
    return {
      error: `${id} has no GitHub thread to answer on: fix it, or a person dismisses it in CodeWhiskers`,
    }
  }
  const words = renderAgentReply(agent, kind, message)
  const url = await replyToReviewComment(ref, Number(threadId), words)
  if (kind !== 'fixed') {
    void answerAfterReview(ref, {
      kind,
      finding,
      threadId: Number(threadId),
      replyId: Number(commentIdOf(url)) || null,
      round: contract.round,
      agent,
      message,
    })
  }
  return { url }
}
