import type { LlmFinding, Review } from '@code-whiskers/whiskers-domain'
import { isOnlyTooLong, isWhole } from '../coverage'
import { readDecisions } from '../decisions'
import type { PrRef } from '../github'
import { closeRound, earlierBlockers, rowsBeforeRound, rowsNewestFirst } from '../loop'
import type { ReviewCoverage } from '../render'
import { settleFindings, standingOf, suppressedFindings } from '../settle'
import type { ClosedRound, Decisions } from '../types'
import type { PullRequestReading } from './types'

/** A push that changed nothing of the pull request's own, or nothing reviewable, is no round. */
export function isSilent({ delta, plan }: PullRequestReading): boolean {
  return delta !== null && plan.chunks.length === 0
}

/** A review takes minutes and people answer while it runs, so once it has read it asks again. */
async function latestDecisions(ref: PrRef, read: PullRequestReading): Promise<Decisions> {
  if (read.plan.chunks.length === 0) return read.decisions
  const { threads, suppressions } = await readDecisions(ref)
  return {
    threads: threads ?? read.decisions.threads,
    suppressions: suppressions ?? read.decisions.suppressions,
  }
}

/** Weighs what the model raised against what people decided and what earlier rounds left open. */
export async function settleRound(
  ref: PrRef,
  review: Review,
  read: PullRequestReading,
  raised: LlmFinding[],
  coverage: ReviewCoverage,
): Promise<{ loop: ClosedRound; settledCount: number }> {
  const { history, previous, delta, diff } = read
  const decisions = await latestDecisions(ref, read)
  const suppressed = suppressedFindings(decisions.suppressions ?? [])
  const { threads, isOpen } = standingOf({
    threads: decisions.threads,
    rows: previous?.findings ?? [],
    history: history.findings,
    suppressed,
  })
  const { fresh, repeated, settled } = settleFindings(raised, threads, suppressed)
  const round = (isSilent(read) ? previous?.review.round : null) ?? review.round ?? 1
  const unread = coverage.unread.map(({ file }) => file)
  const loop = closeRound({
    ref,
    round,
    fresh,
    repeated,
    priorThreads: threads,
    earlier: earlierBlockers({
      threads,
      rows: previous?.findings.filter(isOpen) ?? [],
      history: history.findings,
      raised: [...fresh, ...repeated],
      delta,
      diff,
      unseen: new Set(unread.filter((file) => !read.leftUnread.includes(file))),
    }),
    previous: rowsNewestFirst(history),
    before: rowsBeforeRound(history, round).filter(isOpen),
    isComplete: isWhole(coverage),
    isTooLong: isOnlyTooLong(coverage),
  })
  return { loop, settledCount: settled.length }
}
