import type { Review } from '@code-whiskers/whiskers-domain'
import type { LoopHistory } from '../../queries'
import { coverageOf, isOnlyTooLong, isWhole } from '../coverage'
import { readDecisions } from '../decisions'
import { askInsider, type PrRef } from '../github'
import {
  buildReviewContract,
  dismissedLate,
  findingOfRow,
  historyUntil,
  limitLoop,
  loopVerdict,
  reopenedFindings,
  roundBeganAt,
  rowsBeforeRound,
  rowsNewestFirst,
  rowsOf,
} from '../loop'
import { reviewVerdict, standingOf, suppressedFindings, withdrawnSince } from '../settle'
import { storedReport } from '../stored-report'
import type { WeighedRound, WeighInput } from './types'

/**
 * Where the last round stands now that people have decided more. Nothing is read again: findings
 * answered on GitHub are let go, and a blocker somebody opened again comes back.
 */
function weighAgain(input: WeighInput): WeighedRound {
  const { ref, review, history, suppressed } = input
  const round = review.round ?? 1
  const rows = rowsOf(history, review.id)
  const { threads, isOpen, isDismissed } = standingOf({
    threads: input.threads,
    rows,
    history,
    suppressed,
  })
  const answered = rows.filter((row) => !isOpen(row) && !isDismissed(row))
  const state = { ref, round, threads, rows, previous: rowsNewestFirst(history) }
  const reopened = reopenedFindings(state)
  const dismissed = dismissedLate(state, roundBeganAt(history, review))
  const findings = [...rows.filter(isOpen).map((row) => findingOfRow(row, ref, round)), ...reopened]

  const coverage = coverageOf(review)
  const verdict = reviewVerdict(findings, isWhole(coverage))
  const loop = limitLoop(
    loopVerdict(findings, isWhole(coverage)),
    round,
    findings,
    rowsBeforeRound(historyUntil(history, review.createdAt), round).filter(isOpen),
    isOnlyTooLong(coverage),
  )
  const open = new Set(reopened.map(({ fingerprint }) => fingerprint))
  return {
    report: storedReport(review, verdict, findings),
    contract: buildReviewContract({
      ref,
      headSha: review.headSha,
      round,
      verdict: loop.verdict,
      fixed: review.fixedSinceLastRound.filter((id) => !open.has(id)),
      withdrawn: [
        ...review.withdrawnSinceLastRound.filter((id) => !open.has(id)),
        ...withdrawnSince(answered, threads),
      ],
      findings,
      coverage,
    }),
    answered,
    reopened,
    dismissed,
    threads,
    isChanged:
      answered.length > 0 ||
      reopened.length > 0 ||
      dismissed.length > 0 ||
      verdict !== review.verdict ||
      loop.verdict !== review.loopVerdict,
  }
}

/** The same with what people decided by now; null when GitHub or studio does not say. */
export async function weighNow(
  ref: PrRef,
  review: Review,
  history: LoopHistory,
): Promise<WeighedRound | null> {
  const { threads, suppressions } = await readDecisions(ref, askInsider)
  // With a no for want of an answer, somebody's earlier decision would seem taken back.
  if (!threads || !suppressions) return null
  return weighAgain({ ref, review, history, threads, suppressed: suppressedFindings(suppressions) })
}
