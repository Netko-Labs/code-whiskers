import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import type { TokenTally } from '../../shared/llm'
import { withoutDisprovedCompileClaims } from '../ci'
import { isWhole, partialSummary } from '../coverage'
import type { PrHead, PrRef } from '../github'
import { nothingNewSince, resolveOutcome, reviewChunks } from '../outcome'
import { type ReviewProvider, reviewProvider, sessionOnDemand } from '../providers'
import { uncheckedReasons } from '../recheck'
import type { ReviewReport } from '../render'
import { reviewVerdict } from '../settle'
import { readPullRequest } from './read'
import { isSilent, settleRound } from './settle'
import type { AskInput, PipelineAttempt, PipelineResult, RunReviewOptions, Weighed } from './types'

const logger = createLogger('whiskers-review')

/**
 * All that models are asked in one review, through one session: what the change gets wrong, and
 * whether it settles the blockers earlier rounds left open.
 */
async function askModels(provider: ReviewProvider, input: AskInput): Promise<Weighed> {
  const { ref, headSha, review, read, tokens, attempt } = input
  const { owner, repo } = ref
  const session = sessionOnDemand(provider, { owner, repo, headSha })
  try {
    const { chunks, unread } = read.plan
    const outcomes = await reviewChunks(session, chunks, read.context, tokens, provider.concurrency)
    const { review: raw, coverage } = resolveOutcome(outcomes, unread)
    if (!isWhole(coverage)) logger.warn({ ...ref, ...coverage }, 'partial review')
    const raised = await withoutDisprovedCompileClaims(ref, headSha, raw.findings)
    const checkpoint = () => attempt.checkpoint('model')
    const asking = { session: session.open, tokens, checkpoint }
    const settled = await settleRound({ ref, headSha, review, read, raised, coverage, asking })
    const { fixedFingerprints, withdrawnFingerprints } = settled.loop
    const letGo = fixedFingerprints.length + withdrawnFingerprints.length
    const summary =
      isSilent(read) && read.delta ? nothingNewSince(read.delta.from, letGo) : raw.summary
    return { ...settled, raw: { ...raw, summary }, coverage }
  } finally {
    await session.close()
  }
}

/**
 * All of a review that is paid for: gather what the PR and the repo say, review the diff chunk by
 * chunk, and settle the findings against what humans already answered. Nobody is told.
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
  const asked = await askModels(provider, { ref, headSha, review, read, tokens, attempt })
  const { raw, coverage, loop, settledCount } = asked
  const isComplete = isWhole(coverage)
  const verdict = reviewVerdict(loop.findings, isComplete)
  const summary = isComplete ? raw.summary : partialSummary(raw.summary, coverage)
  const merged = { ...raw, summary, findings: loop.findings, verdict }
  const report: ReviewReport = {
    review: merged,
    model: review.model ?? provider.model,
    coverage,
    skippedNotes: read.memory.skipped,
    // A push that left nothing to read rests on what the review before it was told.
    remarks: isSilent(read) ? (read.previous?.review.remarks ?? []) : read.remarks,
    unchecked: uncheckedReasons(loop.findings),
  }

  logger.info(
    {
      ...ref,
      reviewId: review.id,
      verdict,
      loopVerdict: loop.verdict,
      round: loop.round,
      fixed: loop.fixedFingerprints.length,
      withdrawn: loop.withdrawnFingerprints.length,
      unchecked: report.unchecked?.length,
      fresh: loop.fresh.length,
      open: loop.findings.length,
      settled: settledCount,
      chunks: read.plan.chunks.length,
      tokens,
    },
    'review weighed',
  )
  return {
    report,
    merged,
    deltaFrom: read.delta?.from ?? null,
    loop,
    memoryApplied: read.memory.applied,
    memorySkipped: read.memory.skipped,
    previous: read.previous,
    settledCount,
    diff: read.diff,
  }
}
