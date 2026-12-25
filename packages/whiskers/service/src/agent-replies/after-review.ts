import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { getPullRequestContract, isReviewRunning } from '../queries'
import {
  acknowledge,
  BLOCKING_SEVERITIES,
  commentIdOf,
  fetchBotThreads,
  isWaitedFor,
  type PrRef,
} from '../review'
import { busyWith } from '../shared/busy'
import { answerAgent } from './answer'
import { REVIEW_POLL_MS, REVIEW_WAIT_MS } from './constants'
import type { AgentRequest } from './types'

const logger = createLogger('whiskers-agent-replies')

async function reviewEnds(ref: PrRef): Promise<void> {
  const until = Date.now() + REVIEW_WAIT_MS
  while (Date.now() < until && (await isReviewRunning(ref))) await Bun.sleep(REVIEW_POLL_MS)
}

/** What is left of the objection after the review: null when it was answered, or the blocker is gone. */
async function whatIsLeft(ref: PrRef, request: AgentRequest): Promise<AgentRequest | null> {
  const threads = await fetchBotThreads(ref, whiskersEnvConfig.github.botHandle)
  const thread = threads.find(({ url }) => commentIdOf(url) === String(request.threadId))
  if (thread && !isWaitedFor(thread)) return null
  const contract = await getPullRequestContract(ref.owner, ref.repo, ref.prNumber)
  const finding = contract?.blockers.find(({ id }) => id === request.finding.id)
  return contract && finding ? { ...request, finding, round: contract.round } : null
}

/** What needs an answer of its own, once a review that is on its way has had its say. */
async function stillDue(ref: PrRef, request: AgentRequest): Promise<AgentRequest | null> {
  const { kind, finding, replyId } = request
  if (kind !== 'disagree' || !BLOCKING_SEVERITIES.has(finding.severity)) return request
  try {
    if (!(await isReviewRunning(ref))) return request
    if (replyId !== null) await acknowledge(ref, replyId, true).catch(() => undefined)
    await reviewEnds(ref)
    return await whatIsLeft(ref, request)
  } catch (error) {
    logger.warn(
      { ...ref, err: error instanceof Error ? error.message : String(error) },
      'review not waited for: the objection gets a check of its own',
    )
    return request
  }
}

/**
 * Answers a coding agent. A review checks every open blocker and tells the agents that wait on one,
 * so an objection made while one is on its way is left to it: one look at the code, not two. A
 * worker that stops waits for its answers, but not for that review: the next worker starts it again.
 * Never throws.
 */
export async function answerAfterReview(ref: PrRef, request: AgentRequest): Promise<void> {
  const due = await stillDue(ref, request)
  if (due) await busyWith(answerAgent(ref, due))
}
