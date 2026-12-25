import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import type { LoopHistory } from '../../queries'
import { answeredOn } from '../../shared/review-state'
import { coverageOf, isOnlyTooLong, isWhole } from '../coverage'
import { readDecisions } from '../decisions'
import { askInsider, type PrRef } from '../github'
import {
  answeredLast,
  answeredMeanwhile,
  buildReviewContract,
  dismissedLate,
  findingOfRow,
  historyUntil,
  isNews,
  limitLoop,
  loopVerdict,
  reopenedFindings,
  roundBeganAt,
  rowsBeforeRound,
  rowsNewestFirst,
  rowsOf,
  withAnswered,
  withAnswers,
} from '../loop'
import { reviewVerdict, standingOf, suppressedFindings, withdrawnSince } from '../settle'
import { storedReport } from '../stored-report'
import type { WeighedRound, WeighInput } from './types'

/**
 * Where the last round stands now that people have decided more. Nothing is read again: findings
 * answered on GitHub are let go, and what somebody opened again comes back.
 */
function weighAgain(input: WeighInput): WeighedRound {
  const { ref, review, history, suppressed } = input
  const round = review.round ?? 1
  const rows = rowsOf(history, review.id)
  // One that was answered is still known by its names and its words.
  const known = withAnswered(history)
  const { threads, isOpen, isDismissed } = standingOf({
    threads: input.threads,
    rows,
    history: known,
    suppressed,
  })
  const isSettled = (row: Finding) => !isOpen(row) && !isDismissed(row)
  const asFinding = (row: Finding) => findingOfRow(row, ref, round)
  const kept = answeredOn([review], rows)
  const answered = withAnswers([...rows, ...kept].filter(isSettled), threads, ref, round).filter(
    (finding) => isNews(finding, kept),
  )
  const back = kept.filter((row) => !isSettled(row))
  const state = {
    ref,
    round,
    threads,
    rows: [...rows.filter((row) => !isSettled(row)), ...back],
    previous: rowsNewestFirst(known),
    answered: answeredLast(history),
  }
  const reopened = [...back.filter(isOpen).map(asFinding), ...reopenedFindings(state)]
  const dismissed = [
    ...back.filter(isDismissed).map(asFinding),
    ...dismissedLate(state, answeredMeanwhile(known, review), roundBeganAt(history, review)),
  ]
  const findings = [...rows.filter(isOpen).map(asFinding), ...reopened]
  const told = new Set([...reopened, ...answered].map(({ fingerprint }) => fingerprint))
  const fixed = review.fixedSinceLastRound.filter((id) => !told.has(id))
  const foundWrong = review.withdrawnSinceLastRound.filter((id) => !told.has(id))
  // A round that settled something itself does not stand still, whatever was answered since.
  const hasSettled = [...fixed, ...foundWrong].some(
    (id) => !kept.some(({ fingerprint }) => fingerprint === id),
  )

  const coverage = coverageOf(review)
  const verdict = reviewVerdict(findings, isWhole(coverage))
  const loop = limitLoop(
    loopVerdict(findings, isWhole(coverage)),
    round,
    findings,
    hasSettled
      ? []
      : rowsBeforeRound(historyUntil(history, review.createdAt), round).filter(isOpen),
    isOnlyTooLong(coverage),
  )
  const openAgain = new Set(reopened.map(({ fingerprint }) => fingerprint))
  const withdrawn = withdrawnSince(answered, threads).filter((id) => !openAgain.has(id))
  return {
    report: storedReport(review, verdict, findings),
    contract: buildReviewContract({
      ref,
      headSha: review.headSha,
      round,
      verdict: loop.verdict,
      fixed,
      withdrawn: [...foundWrong, ...withdrawn],
      findings,
      coverage,
      remarks: review.remarks,
    }),
    answered,
    withdrawn,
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
