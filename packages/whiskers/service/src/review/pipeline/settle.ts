import type { Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import { isOnlyTooLong, isWhole } from '../coverage'
import { readDecisions } from '../decisions'
import { placeAfter } from '../delta'
import type { PrRef } from '../github'
import { newSideLines } from '../grounding'
import { closeRound, findingOfRow, rowsBeforeRound, rowsNewestFirst } from '../loop'
import { openBlockers, recheckBlockers } from '../recheck'
import { BLOCKING_SEVERITIES } from '../render'
import {
  isSameFinding,
  type Standing,
  settleFindings,
  standingOf,
  suppressedFindings,
  withdrawnSince,
} from '../settle'
import type { Decisions, ReviewedFinding } from '../types'
import type { PullRequestReading, SettledRound, SettleInput } from './types'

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
  return delta ? !delta.own : previous?.review.headSha === headSha
}

/**
 * The loop counts what pushes brought: one that left nothing to read goes on with the round before
 * it, and so does whoever has the same commit read again.
 */
function roundOf({ read, headSha, review }: SettleInput): number {
  const last = read.previous?.review
  const isSameRound = last?.headSha === headSha || isSilent(read)
  return (isSameRound ? last?.round : null) ?? review.round ?? 1
}

/**
 * The suggestions among `rows`, where their code is now. Nobody is asked about them again, so a push
 * that left nothing to read leaves them as they were, but for those whose line it took back.
 */
function suggestionsLeft(
  rows: Finding[],
  round: number,
  { ref, read }: SettleInput,
): ReviewedFinding[] {
  const { delta, diff } = read
  if (!delta || !isSilent(read)) return []
  const shown = newSideLines(diff)
  return rows
    .filter(({ severity }) => !BLOCKING_SEVERITIES.has(severity))
    .flatMap((row) => {
      const { file, line } = placeAfter(delta.raw, row.file, row.line)
      const isThere = shown.has(file) && (line !== null || row.line === null)
      return isThere ? [{ ...findingOfRow(row, ref, round), file, line }] : []
    })
}

/** Those of the last round's findings that people answered since and the model left alone. */
function answeredSince(
  rows: Finding[],
  { threads, isOpen }: Pick<Standing, 'threads' | 'isOpen'>,
  raisedAgain: LlmFinding[],
): Finding[] {
  const withdrawn = withdrawnSince(rows, threads)
  return rows.filter(
    (row) =>
      !isOpen(row) &&
      !withdrawn.includes(row.fingerprint ?? '') &&
      !raisedAgain.some((finding) => isSameFinding(finding, row)),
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
  const { threads, isOpen } = standingOf({
    threads: decisions.threads,
    rows: previous?.findings ?? [],
    history,
    suppressed,
  })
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
  const findings = [...loop.findings, ...suggestionsLeft(rows, round, input)]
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
