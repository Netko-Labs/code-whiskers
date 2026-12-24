import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { completeReview } from '../../src/mutations'
import { getReview, getReviewRound } from '../../src/queries'
import { unreadPaths } from '../../src/review/coverage'
import { runPipeline } from '../../src/review/pipeline'
import type { PipelineResult } from '../../src/review/types'
import { createTokenTally } from '../../src/shared/llm'
import { type PullRequest, REF } from './pull-request'
import { insertReview } from './reviews'

export type Pushed = { result: PipelineResult; review: Review; findings: Finding[] }

/** Reads the pull request's head and stores the round: a review without its queue and its check. */
export async function reviewPush(pull: PullRequest, isForced = false): Promise<Pushed> {
  const { owner, repo, prNumber } = REF
  const review = await insertReview({
    owner,
    repo,
    prNumber,
    headSha: pull.head,
    status: 'running',
    model: 'test/model',
    round: await getReviewRound(owner, repo, prNumber),
  })
  const head = {
    sha: pull.head,
    baseSha: 'base000',
    branch: 'cart',
    sameRepo: true,
    state: pull.state,
    title: 'Cart totals',
    body: '',
    author: 'ana',
    additions: 10,
    deletions: 2,
  }
  const attempt = { isPosted: false, checkpoint: async () => {} }
  const result = await runPipeline(REF, head, review, createTokenTally(), attempt, {
    force: isForced,
  })
  await completeReview(review.id, {
    status: 'completed',
    verdict: result.merged.verdict,
    loopVerdict: result.loop.verdict,
    round: result.loop.round,
    fixedSinceLastRound: result.loop.fixedFingerprints,
    unreadFiles: unreadPaths(result.report.coverage),
    memoryApplied: result.memoryApplied,
    memorySkipped: result.memorySkipped,
    summary: result.merged.summary,
    diffScope: result.deltaFrom ? 'delta' : 'full',
    deltaFrom: result.deltaFrom,
    model: 'test/model',
  })
  const stored = await getReview(review.id)
  if (!stored) throw new Error('review not stored')
  return { result, ...stored }
}
