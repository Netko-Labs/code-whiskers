import type { LlmFinding, LlmReview } from '@code-whiskers/whiskers-domain'
import { BLOCKING_SEVERITIES } from '../render'
import type { PriorThread, SettledFindings, Suppressed } from '../types'
import { threadClaim } from './rows'
import { closestTo, isSameFinding } from './similar'

/** Somebody with a say decided: on the thread by resolving, replying or 👎, or in the console. */
export function isAnswered(thread: PriorThread): boolean {
  return (
    thread.isResolved ||
    thread.downvotedBy !== undefined ||
    thread.isDismissed === true ||
    thread.replies.length > 0
  )
}

/** A blocker GitHub still shows without an answer, whether or not its code changed since. */
export function isOpenBlocker(thread: PriorThread): boolean {
  return (
    thread.severity !== null &&
    BLOCKING_SEVERITIES.has(thread.severity) &&
    !thread.isFixed &&
    !isAnswered(thread)
  )
}

/**
 * A finding a human already answered, or dismissed in the console, is settled and never raised
 * again. One still waiting on an answer is a repeat: kept, but not posted a second time.
 */
export function settleFindings(
  findings: LlmFinding[],
  threads: PriorThread[],
  suppressed: Suppressed[],
): SettledFindings {
  // What the bot closed as fixed is news when it is raised again, unless somebody dismissed it too.
  const standing = threads.filter((thread) => !thread.isFixed || thread.isDismissed)
  const result: SettledFindings = { fresh: [], repeated: [], settled: [] }
  for (const finding of findings) {
    const thread = closestTo(finding, standing, threadClaim)
    const isNamed = suppressed.some((s) => s.file === finding.file && s.title === finding.title)
    const isSettled = thread
      ? isAnswered(thread)
      : suppressed.some(
          (s) => s.file === finding.file && isSameFinding(finding, { ...s, line: null }),
        )
    if (isNamed || isSettled) result.settled.push(finding)
    else if (thread) result.repeated.push(finding)
    else result.fresh.push(finding)
  }
  return result
}

/**
 * What a review posts, from every finding left open: a blocker asks for changes, anything else is
 * approved. A review that skipped sections vouches for nothing, so instead of an approval — which
 * would lift the bot's own earlier block or satisfy a required review — it posts a comment.
 */
export function reviewVerdict(
  open: Pick<LlmFinding, 'severity'>[],
  isComplete: boolean,
): LlmReview['verdict'] {
  if (open.some((finding) => BLOCKING_SEVERITIES.has(finding.severity))) return 'request_changes'
  return isComplete ? 'approve' : 'comment'
}
