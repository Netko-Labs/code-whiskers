import type { AgentReplyBody } from '@code-whiskers/whiskers-domain'
import { getPullRequestContract } from '../queries'
import { commentIdOf, type PrRef, renderAgentReply, replyToReviewComment } from '../review'
import { busyWith } from '../shared/busy'
import { answerAgent } from './answer'

function refOf(pr: string): PrRef | null {
  const [, owner, repo, number] = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(pr) ?? []
  return owner && repo && number ? { owner, repo, prNumber: Number(number) } : null
}

/**
 * Posts a coding agent's words on the finding's thread, labelled as the agent's: they settle nothing
 * by themselves. The answer to an objection or a question takes minutes and is not waited for.
 */
export async function postAgentReply(
  body: AgentReplyBody,
): Promise<{ url: string } | { error: string }> {
  const { pr, id, kind, message, agent } = body
  const ref = refOf(pr)
  if (!ref) return { error: 'pr must be owner/repo#number' }
  const contract = await getPullRequestContract(ref.owner, ref.repo, ref.prNumber)
  const finding = [...(contract?.blockers ?? []), ...(contract?.suggestions ?? [])].find(
    (item) => item.id === id,
  )
  if (!contract || !finding) return { error: `no open finding ${id} on ${pr}` }
  const threadId = commentIdOf(finding.thread)
  if (!threadId) {
    return {
      error: `${id} has no GitHub thread to answer on: fix it, or a person dismisses it in CodeWhiskers`,
    }
  }
  const words = renderAgentReply(agent, kind, message)
  const url = await replyToReviewComment(ref, Number(threadId), words)
  if (kind !== 'fixed') {
    const replyId = Number(commentIdOf(url)) || null
    const { round } = contract
    void busyWith(
      answerAgent(ref, {
        kind,
        finding,
        threadId: Number(threadId),
        replyId,
        round,
        agent,
        message,
      }),
    )
  }
  return { url }
}
