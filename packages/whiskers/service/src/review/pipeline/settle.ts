import type { AnsweredFinding, Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import { answeredOn } from '../../shared/review-state'
import { isOnlyTooLong, isWhole } from '../coverage'
import { readDecisions } from '../decisions'
import { type Place, placeSince, storedChange } from '../delta'
import type { PrRef } from '../github'
import { newSideLines } from '../grounding'
import {
  answeredBefore,
  answeredLast,
  closeRound,
  findingOfRow,
  isNews,
  rowsBeforeRound,
  rowsNewestFirst,
  withAnswered,
  withAnswers,
} from '../loop'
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
import { inRenamedFiles } from './renamed'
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

/** Whether there is nothing new since the last review that GitHub could show: a merge brings some. */
function isUnchanged({ delta, previous }: PullRequestReading, headSha: string): boolean {
  return delta ? !delta.raw : previous?.review.headSha === headSha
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
    .filter(({ severity }) => !BLOCKING_SEVERITIES.has(severity))
    .flatMap((row) => {
      const { file, line } = placeSince(delta, row.file, row.line)
      const isThere = shown.has(file) && (line !== null || row.line === null)
      return isThere && !again.includes(file)
        ? [{ ...findingOfRow(row, ref, round), file, line }]
        : []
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
  const standing = threads.filter((thread) => !thread.isFixed)
  const isRaised = (row: Finding) =>
    raisedAgain.some((finding) => {
      const thread = closestTo(finding, standing, threadClaim)
      return isSameFinding(finding, row) || (thread !== undefined && isRowOf(row, thread))
    })
  return rows.filter(
    (row) => !isOpen(row) && !withdrawn.includes(row.fingerprint ?? '') && !isRaised(row),
  )
}

/**
 * What people answered since the last review and it did not hear, where its code is now: a review
 * that goes on with the last round knows that, for the others the conversation says it. Nobody has
 * checked it there.
 */
function answersSince(
  rows: Finding[],
  known: AnsweredFinding[],
  { threads, isOpen, isDismissed }: Standing,
  { ref, review, read, round }: Pick<SettleInput, 'ref' | 'review' | 'read'> & { round: number },
): AnsweredFinding[] {
  const settled = [...rows, ...known].filter((row) => !isOpen(row) && !isDismissed(row))
  const placeOf = (finding: Finding): Place => {
    if (read.delta && isSameRound(read)) return placeSince(read.delta, finding.file, finding.line)
    const thread = threads.find((one) => isRowOf(finding, one))
    const { file } = read.delta ? placeSince(read.delta, finding.file, null) : finding
    return { file, line: thread && !thread.isOutdated ? thread.line : null }
  }
  return withAnswers(settled, threads, ref, round)
    .filter((finding) => isNews(finding, known))
    .map((finding) => {
      const { file, line } = placeOf(finding)
      const kept = answeredBefore(review.id)(finding)
      return { ...kept, file, line, recheck: null, recheckReason: null }
    })
}

/**
 * Weighs what the model raised against what people decided, and has the blockers earlier rounds left
 * open checked against the code as it is now.
 */
export async function settleRound(input: SettleInput): Promise<SettledRound> {
  const { ref, headSha, review, read, raised, coverage, asking } = input
  const { history, previous, delta, diff } = read
  const known = withAnswered(history)
  const left = previous?.findings ?? []
  const decisions = await latestDecisions(ref, read)
  const suppressed = suppressedFindings(decisions.suppressions ?? [])
  const standing = standingOf({
    threads: decisions.threads,
    rows: left,
    history: known,
    suppressed,
  })
  const { isOpen } = standing
  const moved = threadsNow(standing.threads, read)
  const threads = raised.length > 0 ? await inRenamedFiles(ref, headSha, moved, read) : moved
  // An answer may be taken back since, which nobody can tell without the conversations.
  const answered = previous && decisions.threads ? answeredOn([previous.review], left) : []
  const before = [...left, ...answered]
  const rows = before.filter(isOpen)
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
        answered: answeredLast(history),
        raised: [...fresh, ...repeated],
        before: previous ? storedChange(previous.review) : null,
        delta,
        diff,
      }),
      isUnlisted: decisions.threads === null,
      history,
      delta,
      diff,
      isUnchanged: isUnchanged(read, headSha),
      unreviewedPaths: read.unreviewedPaths,
    },
    asking,
  )
  const withdrawn = withdrawnSince(left, threads)
  const loop = closeRound({
    ref,
    round,
    fresh,
    repeated,
    priorThreads: threads,
    checked,
    previous: rowsNewestFirst(known),
    before: withdrawn.length > 0 ? [] : rowsBeforeRound(history, round).filter(isOpen),
    isComplete: isWhole(coverage),
    isTooLong: isOnlyTooLong(coverage),
  })
  const findings = [...loop.findings, ...suggestionsLeft(rows, loop, input)]
  const withdrawnFingerprints = [...loop.withdrawnFingerprints, ...withdrawn]
  const told = new Set([
    ...findings.map(({ fingerprint }) => fingerprint),
    ...loop.fixedFingerprints,
    ...withdrawnFingerprints,
  ])
  const news = answersSince(left, answered, { ...standing, threads }, { ref, review, read, round })
  // An answer that came while the last review ran is in the count of that one.
  const lastEnd = previous?.review.completedAt
  const uncounted = answered.filter(({ answer }) => !lastEnd || answer.at > lastEnd)
  const letGo = answeredSince([...left, ...uncounted], { threads, isOpen }, raised)
  return {
    loop: { ...loop, findings, withdrawnFingerprints },
    answered: news.filter(({ fingerprint }) => !told.has(fingerprint)),
    settledCount: settled.length + letGo.length,
  }
}
