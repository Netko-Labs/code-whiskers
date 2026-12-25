import type { Finding } from '@code-whiskers/whiskers-domain'
import { findingTextOf } from '../render'
import { isAnswered, isOpenBlocker, isRowOf, isSameFinding, threadClaim } from '../settle'
import type { PriorThread, ReviewedFinding } from '../types'
import { createFingerprintClaim, identityOfThread, lineageOf } from './fingerprint'
import type { CarryInput, FingerprintClaim, ReopenedInput } from './types'
import { categoryOf } from './utils'

/** An open thread as a finding of the round, worded as it was stored, else as its comment is. */
export function carry(
  thread: PriorThread,
  { ref, round, previous }: CarryInput,
  claim: FingerprintClaim,
): ReviewedFinding {
  const identity = identityOfThread(thread, previous, lineageOf(ref), round)
  const stored: Finding | undefined =
    previous.find((row) => row.fingerprint === identity.fingerprint) ??
    previous.find((row) => isSameFinding(row, threadClaim(thread)))
  const { body, suggestion, doneWhen } = stored ?? findingTextOf(thread.comment ?? '')
  const title = stored?.title ?? thread.title
  return {
    file: thread.path,
    line: thread.line,
    severity: thread.severity ?? 'high',
    category: categoryOf(stored?.category ?? thread.category),
    title,
    body,
    suggestion,
    evidence: stored?.evidence ?? '',
    doneWhen,
    fingerprint: claim(identity.fingerprint, { file: thread.path, title }),
    sinceRound: identity.sinceRound,
    threadUrl: thread.url ?? stored?.threadUrl ?? null,
  }
}

/** The threads the round has no finding for though it should, an outdated one on no line by now. */
function carryMissing(
  input: ReopenedInput,
  belongs: (thread: PriorThread) => boolean,
): ReviewedFinding[] {
  const { rows, threads } = input
  const claim = createFingerprintClaim(lineageOf(input.ref))
  for (const row of rows) if (row.fingerprint) claim(row.fingerprint, row)
  return threads
    .filter((thread) => belongs(thread) && !rows.some((row) => isRowOf(row, thread)))
    .map((thread) => carry(thread.isOutdated ? { ...thread, line: null } : thread, input, claim))
}

/**
 * The findings somebody opened again since the round ended, as its own: what had been answered and
 * is no more, and any other open blocker. The review let go of an outdated one of those, so that
 * counts only when a person says it still holds.
 */
export function reopenedFindings(input: ReopenedInput): ReviewedFinding[] {
  const isAnswerGone = (thread: PriorThread) =>
    !thread.isFixed && !isAnswered(thread) && input.answered.some((row) => isRowOf(row, thread))
  return carryMissing(
    input,
    (thread) =>
      isAnswerGone(thread) ||
      (isOpenBlocker(thread) && (!thread.isOutdated || thread.isReopened === true)),
  )
}

/**
 * Findings that left the round for a 👎 or an `ignore` before the console had heard of it: something
 * else was counted before the next reaction scan, or before the webhook came. Now that the console
 * dismissed them, they belong on the review again, to be brought back from there. `left` are those
 * the round lost like that, `since` is when it began.
 */
export function dismissedLate(
  input: ReopenedInput,
  left: Finding[],
  since: Date,
): ReviewedFinding[] {
  return carryMissing(
    input,
    (thread) =>
      thread.isDismissed === true &&
      !!thread.ignoredAt &&
      new Date(thread.ignoredAt) > since &&
      left.some((row) => isRowOf(row, thread)),
  )
}
