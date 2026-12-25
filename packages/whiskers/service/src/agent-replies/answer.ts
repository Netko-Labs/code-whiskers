import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { answerQuestion, tellCutShort, tellFailure } from '../mentions'
import { acknowledge, fetchThreadRoot, type PrRef, renderRulingMarker } from '../review'
import { busyWith } from '../shared/busy'
import { settleDispute } from './dispute'
import { inTurn } from './queue'
import type { AgentRequest, Unanswered } from './types'

const logger = createLogger('whiskers-agent-replies')

// Findings being checked: an objection made meanwhile gets the answer that is on its way.
const underWay = new Set<string>()

async function carryOut(ref: PrRef, request: AgentRequest): Promise<void> {
  if (request.kind === 'disagree') return await settleDispute(ref, request)
  const { threadId, agent: author, message: body } = request
  const thread = await fetchThreadRoot(ref, threadId)
  await answerQuestion(ref, { author, isAgent: true, thread, body }, body)
}

function unansweredBy({ kind, threadId, agent: author, round }: AgentRequest): Unanswered {
  const asked = { author, isAgent: true, thread: { id: threadId } }
  if (kind === 'question') return { asked, command: 'question', marker: '' }
  return { asked, command: 'ruling', marker: renderRulingMarker({ outcome: 'failed', round }) }
}

async function respond(ref: PrRef, request: AgentRequest): Promise<void> {
  const { kind, replyId } = request
  if (replyId !== null) await acknowledge(ref, replyId, true).catch(() => undefined)
  try {
    await carryOut(ref, request)
  } catch (error) {
    logger.warn(
      { ...ref, kind, err: error instanceof Error ? error.message : String(error) },
      'coding agent not answered',
    )
    reportError(error, { tags: { task: `agent-${kind}`, repo: `${ref.owner}/${ref.repo}` } })
    const { asked, command, marker } = unansweredBy(request)
    await tellFailure(ref, asked, command, error, marker)
  }
}

/** A few at a time. Who still waits when the worker is replaced hears that. */
async function answer(ref: PrRef, request: AgentRequest): Promise<void> {
  await busyWith(
    inTurn(() => respond(ref, request)),
    async () => {
      const { asked, command, marker } = unansweredBy(request)
      await tellCutShort(ref, asked, command, marker)
    },
  )
}

/**
 * Answers a coding agent on the finding's thread: a question like anybody's, an objection with a
 * ruling. What goes wrong is said there too. Never throws.
 */
export async function answerAgent(ref: PrRef, request: AgentRequest): Promise<void> {
  if (request.kind === 'question') return await answer(ref, request)
  const key = `${ref.owner}/${ref.repo}:${request.threadId}`
  if (underWay.has(key)) return
  underWay.add(key)
  try {
    await answer(ref, request)
  } finally {
    underWay.delete(key)
  }
}
