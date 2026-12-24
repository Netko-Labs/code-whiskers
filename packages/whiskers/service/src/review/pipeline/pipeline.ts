import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { clearFindings, createFindings } from '../../mutations'
import type { TokenTally } from '../../shared/llm'
import { withoutDisprovedCompileClaims } from '../ci'
import { isWhole, partialSummary } from '../coverage'
import type { PrHead, PrRef } from '../github'
import { findingRows, withThreadUrls } from '../loop'
import { rulesAmong } from '../memory'
import { nothingNewSince, resolveOutcome, reviewChunks } from '../outcome'
import { reviewProvider } from '../providers'
import type { ReviewReport } from '../render'
import { reviewVerdict } from '../settle'
import type { PipelineAttempt, PipelineResult, RunReviewOptions } from '../types'
import { postRound } from './post'
import { readPullRequest } from './read'
import { isSilent, settleRound } from './settle'

const logger = createLogger('whiskers-review')

/**
 * One attempt: gather what the PR and the repo say, review the diff chunk by chunk, settle the
 * findings against what humans already answered, persist, and post what is new to GitHub.
 */
export async function runPipeline(
  ref: PrRef,
  head: PrHead,
  review: Review,
  tokens: TokenTally,
  attempt: PipelineAttempt,
  options: RunReviewOptions,
): Promise<PipelineResult> {
  const headSha = head.sha
  const provider = await reviewProvider()
  const read = await readPullRequest({
    ref,
    head,
    review,
    options,
    chunkChars: provider.chunkChars,
  })
  await attempt.checkpoint('model')
  const outcomes = await reviewChunks(
    provider,
    { owner: ref.owner, repo: ref.repo, headSha },
    read.plan.chunks,
    read.context,
    tokens,
  )
  const { review: raw, coverage } = resolveOutcome(
    outcomes,
    read.plan.unread,
    isSilent(read) && read.delta ? nothingNewSince(read.delta.from) : undefined,
  )
  const isComplete = isWhole(coverage)
  if (!isComplete) logger.warn({ ...ref, ...coverage }, 'partial review')

  const checked = await withoutDisprovedCompileClaims(ref, headSha, raw.findings)
  const { loop, settledCount } = await settleRound(ref, review, read, checked, coverage)
  const verdict = reviewVerdict(loop.findings, isComplete)
  const summary = isComplete ? raw.summary : partialSummary(raw.summary, coverage)
  const merged = { ...raw, summary, findings: loop.findings, verdict }
  const report: ReviewReport = {
    review: merged,
    model: review.model ?? provider.model,
    coverage,
    skippedRules: rulesAmong(read.memory.skipped),
  }

  await clearFindings(review.id)
  await createFindings(findingRows(review.id, loop.findings))
  const threadUrls = await postRound({
    ref,
    headSha,
    review,
    report,
    loop,
    diff: read.diff,
    previous: read.previous,
    settledCount,
    attempt,
  })
  logger.info(
    {
      ...ref,
      reviewId: review.id,
      verdict,
      loopVerdict: loop.verdict,
      round: loop.round,
      fixed: loop.fixedFingerprints.length,
      fresh: loop.fresh.length,
      open: loop.findings.length,
      settled: settledCount,
      chunks: read.plan.chunks.length,
      tokens,
    },
    'review completed',
  )
  return {
    report,
    merged,
    deltaFrom: read.delta?.from ?? null,
    loop: withThreadUrls(loop, threadUrls),
    memoryApplied: read.memory.applied,
    memorySkipped: read.memory.skipped,
  }
}
