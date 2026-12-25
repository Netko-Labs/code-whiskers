import { getPullRequestContract, hasStandingVerdict } from '../../queries'
import type { PrRef } from '../github'
import { inTime } from '../in-time'
import { applyDecision } from '../recompute'
import { COUNTING_MS, UNCOUNTED } from './constants'

/** Whether the commit is still cleared: the caller was told so by an earlier request. */
async function isCleared(ref: PrRef, sha: string): Promise<boolean> {
  const contract = await getPullRequestContract(ref.owner, ref.repo, ref.prNumber, sha)
  return contract?.verdict === 'mergeable' && (await hasStandingVerdict(ref, sha))
}

/**
 * Why the verdict does not clear this commit once all that people decided by now is counted, or null.
 * The worker may not have heard of a decision yet, and one it is telling GitHub of is not stored.
 */
export async function objectionTo(
  ref: PrRef,
  sha: string,
  waitMs = COUNTING_MS,
): Promise<string | null> {
  const counted = await inTime(applyDecision(ref), waitMs).catch(() => null)
  if (!(await isCleared(ref, sha))) {
    return 'the verdict on this commit no longer stands; ask whether it is ready again'
  }
  return counted && 'contract' in counted ? null : UNCOUNTED
}
