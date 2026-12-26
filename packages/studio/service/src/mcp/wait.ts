import { type LoopStatus, WAIT_MAX_SECONDS } from '@code-whiskers/studio-domain'
import { isStopping, sleepUntilStop } from '../shared'
import { PUSH_ARRIVAL_MS, WAIT_POLL_MS } from './constants'
import { fetchLoopReview, fetchLoopStatus } from './loop-client'
import { hasVerdict, nextStep, noteOn, standingOf } from './standing'
import type { PrRef, ToolResult, WaitClock, WaitRequest, WorkerFailure } from './types'
import { fail, isSameCommit, nameOf, ok, reviewAnswer, shortSha } from './utils'

const CLOCK: WaitClock = { now: Date.now, sleep: sleepUntilStop, isStopping }

const GIVE_UP = new Set<LoopStatus['state']>(['failed', 'superseded', 'paused', 'closed'])

/** The digest once `sha` is reviewed; the newest push has to be done with every review of it. */
async function finishedReview(
  pr: PrRef,
  { sha, detail }: WaitRequest,
  status: LoopStatus,
  isNewest: boolean,
): Promise<ToolResult | null> {
  if (isNewest && !hasVerdict(status)) return null
  if (!status.reviewedHead || !isSameCommit(status.reviewedHead, sha)) return null
  const review = await fetchLoopReview(pr, status.reviewedHead)
  if ('error' in review) return review.isPassing ? null : fail(review.error)
  if (!review.value) return null
  return reviewAnswer(review.value, detail, noteOn(status, review.value.head), status.mayAskAgain)
}

/** The answer that ends the wait, or null while `sha` may still get its review. */
async function outcomeOf(
  pr: PrRef,
  request: WaitRequest,
  status: LoopStatus,
  waitedMs: number,
): Promise<ToolResult | null> {
  const { sha } = request
  const isNewest = !status.head || isSameCommit(status.head, sha)
  const finished = await finishedReview(pr, request, status, isNewest)
  if (finished) return finished
  if (isNewest) return GIVE_UP.has(status.state) ? fail(nextStep(status)) : null
  if (waitedMs < PUSH_ARRIVAL_MS) return null
  return fail(
    `${shortSha(sha)} is not the newest push of ${nameOf(pr)}: ${standingOf(status)} Wait for ${status.head}, or push ${shortSha(sha)} first.`,
  )
}

function notYet(
  pr: PrRef,
  { sha }: WaitRequest,
  last: LoopStatus | WorkerFailure,
  now: number,
): ToolResult {
  const again = `Call wait_for_review again with ${shortSha(sha)}.`
  if ('isPassing' in last) return fail(`${last.error}. ${again}`)
  if (last.head && !isSameCommit(last.head, sha)) {
    const newest = shortSha(last.head)
    return ok(
      `The newest push ${nameOf(pr)} shows is ${newest}, not ${shortSha(sha)} yet. ${again} If ${newest} came after it, wait for that one.`,
    )
  }
  if (last.state === 'none') {
    return ok(
      `${shortSha(sha)} has not been reviewed yet; a push starts its review by itself, within seconds. ${again} Still the same five minutes after the push: hand over to a person, who can ask for the review on the pull request. A push that GitHub did not announce, or that came while reviews were paused, starts none.`,
    )
  }
  const seconds = last.startedAt ? Math.round((now - Date.parse(last.startedAt)) / 1_000) : 0
  const since = seconds > 0 ? ` It was asked for ${seconds}s ago.` : ''
  return ok(`${standingOf({ ...last, head: sha })}${since} ${again}`)
}

/**
 * Answers once the push is reviewed or its review cannot come, and in any case after
 * WAIT_MAX_SECONDS: clients and proxies drop a call that stays silent much longer. At once when this
 * process has to go: the next call is answered by the one that follows.
 */
export async function waitForReview(
  pr: PrRef,
  request: WaitRequest,
  clock: WaitClock = CLOCK,
): Promise<ToolResult> {
  const startedAt = clock.now()
  const deadline = startedAt + Math.min(request.timeoutSeconds, WAIT_MAX_SECONDS) * 1_000
  for (;;) {
    const answer = await fetchLoopStatus(pr, request.sha)
    if ('error' in answer && !answer.isPassing) return fail(answer.error)
    const outcome =
      'value' in answer ? await outcomeOf(pr, request, answer.value, clock.now() - startedAt) : null
    if (outcome) return outcome
    const left = clock.isStopping() ? 0 : deadline - clock.now()
    if (left <= 0) {
      return notYet(pr, request, 'value' in answer ? answer.value : answer, clock.now())
    }
    await clock.sleep(Math.min(WAIT_POLL_MS, left))
  }
}
