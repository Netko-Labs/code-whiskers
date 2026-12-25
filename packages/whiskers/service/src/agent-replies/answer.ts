import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { answerQuestion, tellCutShort, tellFailure } from '../mentions'
import {
  acknowledge,
  fetchThreadRoot,
  isWaitedFor,
  type PrRef,
  renderRulingMarker,
} from '../review'
import { busyWith } from '../shared/busy'
import { settleDispute } from './dispute'
import { inTurn } from './queue'
import { fetchThread } from './thread'
import type { AgentRequest, Unanswered } from './types'

const logger = createLogger('whiskers-agent-replies')

// Findings being checked, each with the end of its check.
const underWay = new Map<string, Promise<void>>()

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
    logger.warn({ ...ref, kind, err: error }, 'coding agent not answered')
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

const isLeftWaiting = (ref: PrRef, { threadId }: AgentRequest): Promise<boolean> =>
  fetchThread(ref, threadId).then(
    (thread) => thread !== undefined && isWaitedFor(thread),
    () => false,
  )

/**
 * Answers a coding agent on the finding's thread: a question like anybody's, an objection with a
 * ruling. One made while the finding is being checked gets the answer that is on its way, unless
 * that had been given just before. What goes wrong is said there too. Never throws.
 */
export async function answerAgent(ref: PrRef, request: AgentRequest): Promise<void> {
  if (request.kind === 'question') return await answer(ref, request)
  const key = `${ref.owner}/${ref.repo}:${request.threadId}`
  const current = underWay.get(key)
  if (current) {
    await current
    if (await isLeftWaiting(ref, request)) await answerAgent(ref, request)
    return
  }
  const check = answer(ref, request).finally(() => underWay.delete(key))
  underWay.set(key, check)
  await check
}
