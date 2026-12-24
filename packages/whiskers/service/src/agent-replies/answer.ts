import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { answerQuestion, tellFailure } from '../mentions'
import { acknowledge, type PrRef, renderRulingMarker } from '../review'
import { settleDispute } from './dispute'
import { inTurn } from './queue'
import type { AgentRequest } from './types'

const logger = createLogger('whiskers-agent-replies')

// Findings being checked: an objection made meanwhile gets the answer that is on its way.
const underWay = new Set<string>()

async function carryOut(ref: PrRef, request: AgentRequest): Promise<void> {
  if (request.kind === 'disagree') return await settleDispute(ref, request)
  const { finding, threadId, agent: author, message: body } = request
  const { file: path, line } = finding
  const target = { commentId: threadId, path, startLine: null, line, body, author }
  await answerQuestion(ref, target, body, { isAgent: true })
}

async function respond(ref: PrRef, request: AgentRequest): Promise<void> {
  const { kind, threadId: commentId, replyId, agent: author, round } = request
  if (replyId !== null) await acknowledge(ref, replyId, true).catch(() => undefined)
  try {
    await carryOut(ref, request)
  } catch (error) {
    logger.warn(
      { ...ref, kind, err: error instanceof Error ? error.message : String(error) },
      'coding agent not answered',
    )
    reportError(error, { tags: { task: `agent-${kind}`, repo: `${ref.owner}/${ref.repo}` } })
    const asked = { commentId, author }
    if (kind === 'question') return await tellFailure(ref, asked, 'question', error)
    const marker = renderRulingMarker({ outcome: 'failed', round })
    await tellFailure(ref, asked, 'ruling', error, marker)
  }
}

/**
 * Answers a coding agent on the finding's thread, a few at a time: a question like anybody's, an
 * objection with a ruling. What goes wrong is said there too. Never throws.
 */
export async function answerAgent(ref: PrRef, request: AgentRequest): Promise<void> {
  if (request.kind === 'question') return await inTurn(() => respond(ref, request))
  const key = `${ref.owner}/${ref.repo}:${request.threadId}`
  if (underWay.has(key)) return
  underWay.add(key)
  try {
    await inTurn(() => respond(ref, request))
  } finally {
    underWay.delete(key)
  }
}
