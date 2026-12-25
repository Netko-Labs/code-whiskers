import type { Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import { isOnlyTooLong, isWhole } from '../coverage'
import { readDecisions } from '../decisions'
import { placeSince } from '../delta'
import type { PrRef } from '../github'
import { newSideLines } from '../grounding'
import { closeRound, findingOfRow, rowsBeforeRound, rowsNewestFirst } from '../loop'
import { openBlockers, recheckBlockers } from '../recheck'
import { BLOCKING_SEVERITIES } from '../render'
import {
  closestTo,
  isRowOf,
  isSameFinding,
  type Standing,
  settleFindings,
  standingOf,
  suppressedFindings,
  threadClaim,
  withdrawnSince,
} from '../settle'
import type { ClosedRound, Decisions, ReviewedFinding } from '../types'
import type { PullRequestReading, SettledRound, SettleInput } from './types'
import { isSameRound, readAgain, threadsNow } from './utils'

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

/** Whether the pull request's own code is what the last review saw of it. */
function isUnchanged({ delta, previous }: PullRequestReading, headSha: string): boolean {
  if (!delta) return previous?.review.headSha === headSha
  return delta.raw === null || !delta.own
}

/** The loop counts what pushes brought, so whoever has the same commit read again adds no round. */
function roundOf({ read, headSha, review }: SettleInput): number {
  const last = read.previous?.review
  const isGoingOn = last?.headSha === headSha || isSameRound(read)
  return (isGoingOn ? last?.round : null) ?? review.round ?? 1
}

/**
 * The suggestions among `rows` whose file nobody has read again, where their code is now. They stay
 * as they were, but for those whose line a push took back and those that are among `found`.
 */
function suggestionsLeft(
  rows: Finding[],
  { round, findings: found }: ClosedRound,
  { ref, read, coverage }: SettleInput,
): ReviewedFinding[] {
  const { delta, diff } = read
  if (!delta || !isSameRound(read)) return []
  const shown = newSideLines(diff)
  const again = readAgain(read, coverage)
  return rows
    .filter(({ severity, file }) => !BLOCKING_SEVERITIES.has(severity) && !again.includes(file))
    .flatMap((row) => {
      const { file, line } = placeSince(delta, row.file, row.line)
      const isThere = shown.has(file) && (line !== null || row.line === null)
      return isThere ? [{ ...findingOfRow(row, ref, round), file, line }] : []
    })
    .filter(({ fingerprint }) => !found.some((one) => one.fingerprint === fingerprint))
}

/** Those of the last round's findings that people answered since and the model left alone. */
function answeredSince(
  rows: Finding[],
  { threads, isOpen }: Pick<Standing, 'threads' | 'isOpen'>,
  raisedAgain: LlmFinding[],
): Finding[] {
  const withdrawn = withdrawnSince(rows, threads)
  // A row has the line of its own round: where that has moved to, its conversation says.
  const isRaised = (row: Finding) =>
    raisedAgain.some((finding) => {
      const thread = closestTo(finding, threads, threadClaim)
      return isSameFinding(finding, row) || (thread !== undefined && isRowOf(row, thread))
    })
  return rows.filter(
    (row) => !isOpen(row) && !withdrawn.includes(row.fingerprint ?? '') && !isRaised(row),
  )
}

/**
 * Weighs what the model raised against what people decided, and has the blockers earlier rounds left
 * open checked against the code as it is now.
 */
export async function settleRound(input: SettleInput): Promise<SettledRound> {
  const { ref, headSha, read, raised, coverage, asking } = input
  const { history, previous, delta, diff } = read
  const decisions = await latestDecisions(ref, read)
  const suppressed = suppressedFindings(decisions.suppressions ?? [])
  const { threads: standing, isOpen } = standingOf({
    threads: decisions.threads,
    rows: previous?.findings ?? [],
    history,
    suppressed,
  })
  const threads = threadsNow(standing, read)
  const rows = previous?.findings.filter(isOpen) ?? []
  const { fresh, repeated, settled } = settleFindings(raised, threads, suppressed)
  const round = roundOf(input)
  const checked = await recheckBlockers(
    {
      ref,
      headSha,
      blockers: openBlockers({
        threads,
        rows,
        known: history.findings,
        raised: [...fresh, ...repeated],
        delta,
        diff,
      }),
      isUnlisted: decisions.threads === null,
      history,
      delta,
      diff,
      isUnchanged: isUnchanged(read, headSha),
    },
    asking,
  )
  const loop = closeRound({
    ref,
    round,
    fresh,
    repeated,
    priorThreads: threads,
    checked,
    previous: rowsNewestFirst(history),
    before: rowsBeforeRound(history, round).filter(isOpen),
    isComplete: isWhole(coverage),
    isTooLong: isOnlyTooLong(coverage),
  })
  const findings = [...loop.findings, ...suggestionsLeft(rows, loop, input)]
  const withdrawnFingerprints = [
    ...loop.withdrawnFingerprints,
    ...withdrawnSince(previous?.findings ?? [], threads),
  ]
  const answered = answeredSince(previous?.findings ?? [], { threads, isOpen }, settled)
  return {
    loop: { ...loop, findings, withdrawnFingerprints },
    settledCount: settled.length + answered.length,
  }
}
