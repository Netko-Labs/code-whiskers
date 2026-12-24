import type { RecomputeBody } from '@code-whiskers/whiskers-domain'
import { getPullRequestsOfFinding, getReviewedPullRequests } from '../../queries'
import { mapWithConcurrency } from '../../shared/llm'
import type { PrRef } from '../github'
import { DECISION_CONCURRENCY } from './constants'
import { applyDecision } from './queue'

/**
 * Somebody dismissed a finding in the console, or brought one back. Returns the pull requests it
 * may change, which are then corrected one after the other.
 */
export async function applyConsoleDecision({
  repo: slug,
  file,
  title,
}: RecomputeBody): Promise<PrRef[]> {
  const [owner = '', repo = ''] = slug.split('/')
  const numbers =
    file && title
      ? await getPullRequestsOfFinding(owner, repo, { file, title })
      : await getReviewedPullRequests(owner, repo)
  const refs = numbers.map((prNumber) => ({ owner, repo, prNumber }))
  void mapWithConcurrency(refs, applyDecision, DECISION_CONCURRENCY)
  return refs
}
