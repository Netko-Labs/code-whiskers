import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import { countReviewsOf } from '../../queries'
import type { PrRef } from '../github'
import type { ReviewRequest } from '../types'
import { HANDED_OVER, MAX_ATTEMPTS, NOT_NEEDED } from './constants'
import { LIVE_SOURCE, readLoop } from './status'
import type { LoopSource, ReviewStarter } from './types'
import { isSameCommit } from './utils'

/** No model answered for part of the change, or for a blocker of an earlier round. */
const isUnanswered = ({ incomplete, blockers }: ReviewContract): boolean =>
  incomplete?.reason === 'no_answer' || blockers.some(({ not_checked }) => not_checked)

/**
 * A coding agent asking for the newest push to be reviewed again. Only an attempt that failed, was
 * dropped or left something unanswered earns another one, and not without end; anything else starts
 * by itself.
 */
export async function requestAnotherReview(
  asked: PrRef,
  start: ReviewStarter,
  source: LoopSource = LIVE_SOURCE,
): Promise<ReviewRequest | { error: string }> {
  const { ref, status, attempt, contract } = await readLoop(asked, source)
  const { state, error, head } = status
  if (state === 'failed') {
    const failed = attempt ? await countReviewsOf(ref, attempt.headSha, ['failed']) : 0
    if (failed < MAX_ATTEMPTS) return await start(ref)
    return { error: `This push failed ${failed} times (${error}); a person has to look at why` }
  }
  // Its verdict is about the base branch of before, and the review of the new one never began.
  const isUnbegun = state === 'none' && head && contract && isSameCommit(contract.head, head)
  if (isUnbegun) return await start(ref)
  if (state !== 'completed') return { error: NOT_NEEDED[state] }
  if (contract?.verdict === 'needs_human') return { error: HANDED_OVER }
  if (!contract || !isUnanswered(contract)) return { error: NOT_NEEDED.completed }
  const reviewed = await countReviewsOf(ref, contract.head, ['failed', 'completed'])
  if (reviewed < MAX_ATTEMPTS) return await start(ref, 'leftover')
  return {
    error: `This push was reviewed ${reviewed} times and part of it never got an answer; a person has to look at why`,
  }
}
