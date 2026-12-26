import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { completeReview, storeRound } from '../../src/mutations'
import { getReviewRound } from '../../src/queries'
import { findingRows } from '../../src/review/loop'
import { type PipelineResult, postRound, runPipeline } from '../../src/review/pipeline'
import { tellRulings } from '../../src/review/recheck'
import { roundOf } from '../../src/review/run/utils'
import { createTokenTally } from '../../src/shared/llm'
import { type PullRequest, REF } from './pull-request'
import { insertReview, storedReview } from './reviews'

export type Pushed = { result: PipelineResult; review: Review; findings: Finding[] }

/** Reads the pull request's head and keeps what came of it, as a worker does before it tells anybody. */
export async function weighPush(pull: PullRequest, isForced = false) {
  const { owner, repo, prNumber } = REF
  const review = await insertReview({
    owner,
    repo,
    prNumber,
    headSha: pull.head,
    baseRef: 'main',
    status: 'running',
    model: 'test/model',
    round: await getReviewRound(owner, repo, prNumber),
  })
  const head = {
    sha: pull.head,
    baseSha: 'base000',
    branch: 'cart',
    state: pull.state,
    title: 'Cart totals',
    body: pull.body,
    author: 'ana',
    additions: 10,
    deletions: 2,
  }
  const attempt = {
    isStored: true,
    postedAs: null,
    isAnswered: false,
    checkpoint: async () => {},
    waitForRebase: async () => {},
  }
  const weighed = await runPipeline(REF, head, review, createTokenTally(), attempt, {
    force: isForced,
    isAsked: isForced,
    unreviewedPaths: pull.settings.unreviewedPaths ?? [],
  })
  await storeRound(review.id, roundOf(weighed), findingRows(review.id, weighed.loop.findings))
  return { review, attempt, weighed }
}

/**
 * Reads the pull request's head, answers on the threads of earlier blockers and stores the round: a
 * review without its queue, its check and its brief.
 */
export async function reviewPush(pull: PullRequest, isForced = false): Promise<Pushed> {
  const { review, attempt, weighed } = await weighPush(pull, isForced)
  const loop = await postRound(REF, review, weighed, attempt)
  await tellRulings(REF, { headSha: pull.head, round: loop.round }, loop.ruled)
  await completeReview(review.id, {
    ...roundOf(weighed),
    status: 'completed',
    verdict: weighed.merged.verdict,
    diffScope: weighed.deltaFrom ? 'delta' : 'full',
    model: 'test/model',
  })
  return { result: { ...weighed, loop }, ...(await storedReview(review.id)) }
}
