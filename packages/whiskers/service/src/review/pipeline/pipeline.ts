import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { isRebaseDue } from '../../queries'
import type { TokenTally } from '../../shared/llm'
import { withoutDisprovedCompileClaims } from '../ci'
import { isWhole, partialSummary } from '../coverage'
import type { PrHead, PrRef } from '../github'
import {
  ALL_LEFT_OUT,
  nothingNewSince,
  resolveOutcome,
  reviewChunks,
  sameChangeAs,
} from '../outcome'
import { type ReviewProvider, reviewProvider, sessionOnDemand } from '../providers'
import { uncheckedReasons } from '../recheck'
import type { ReviewCoverage, ReviewReport } from '../render'
import { reviewVerdict } from '../settle'
import { readPullRequest } from './read'
import { remarksOn } from './remarks'
import { isSilent, settleRound } from './settle'
import type {
  AskInput,
  PipelineAttempt,
  PipelineResult,
  PullRequestReading,
  RunReviewOptions,
  Weighed,
} from './types'
import { readAgain, readBefore } from './utils'

const logger = createLogger('whiskers-review')

/** What a round says of itself that goes on with the one before it; null when a push was read. */
function summaryOf(
  read: PullRequestReading,
  review: Review,
  coverage: ReviewCoverage,
  settled: number,
): string | null {
  const where = readBefore(read, review)
  if (where) {
    return sameChangeAs(where, {
      again: readAgain(read, coverage),
      isWhole: isWhole(coverage),
      settled,
    })
  }
  return isSilent(read) && read.delta ? nothingNewSince(read.delta.from, settled) : null
}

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
    const isAllLeftOut = read.leftOut.length > 0 && unread.length === 0
    const whyNothing = isAllLeftOut ? ALL_LEFT_OUT : undefined
    const { review: raw, coverage } = resolveOutcome(outcomes, unread, whyNothing)
    if (!isWhole(coverage)) logger.warn({ ...ref, ...coverage }, 'partial review')
    const raised = await withoutDisprovedCompileClaims(ref, headSha, raw.findings)
    const checkpoint = () => attempt.checkpoint('model')
    const asking = { session: session.open, tokens, checkpoint }
    const settled = await settleRound({ ref, headSha, review, read, raised, coverage, asking })
    const { fixedFingerprints, withdrawnFingerprints } = settled.loop
    const letGo = fixedFingerprints.length + withdrawnFingerprints.length
    const summary = summaryOf(read, review, coverage, letGo) ?? raw.summary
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
  // Until GitHub has rebased a layer, its diff holds what was merged from below it as well.
  if (!read.delta && !options.isAsked && (await isRebaseDue(review))) await attempt.waitForRebase()
  await attempt.checkpoint('model')
  const asked = await askModels(provider, { ref, headSha, review, read, tokens, attempt })
  const { raw, coverage, loop, answered, settledCount } = asked
  const isComplete = isWhole(coverage)
  const verdict = reviewVerdict(loop.findings, isComplete)
  const summary = isComplete ? raw.summary : partialSummary(raw.summary, coverage)
  const merged = { ...raw, summary, findings: loop.findings, verdict }
  // Whoever waits for CI has to know: a verdict that no model gave is there before most checks are.
  const isUnread = read.plan.chunks.length === 0 && tokens.calls === 0
  const sameAs = readBefore(read, review)
  const report: ReviewReport = {
    review: merged,
    model: isUnread ? null : (review.model ?? provider.model),
    coverage,
    sameAs,
    again: readAgain(read, coverage).length,
    skippedNotes: read.memory.skipped,
    remarks: remarksOn(read, sameAs),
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
    answered,
    settledCount,
    diff: read.diff,
    readChange: isComplete ? read.change : null,
  }
}
