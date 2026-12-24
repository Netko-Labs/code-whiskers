import type { LlmFinding, LoopVerdict, Review } from '@code-whiskers/whiskers-domain'
import { isPartialSummary } from '../coverage'
import { BLOCKING_SEVERITIES } from '../render'

/**
 * Where the loop stands, from every open finding (carried blockers included). A critical blocks
 * outright; a high asks for changes; a review that skipped sections never vouches for a merge.
 * `needs_human` comes from `limitLoop`, which knows what another push cannot change.
 */
export function loopVerdict(
  findings: Pick<LlmFinding, 'severity'>[],
  isComplete: boolean,
): LoopVerdict {
  if (findings.some((f) => f.severity === 'critical')) return 'blocked'
  if (findings.some((f) => BLOCKING_SEVERITIES.has(f.severity))) return 'needs_changes'
  return isComplete ? 'mergeable' : 'needs_changes'
}

/**
 * Where a stored review stands. One from before the loop has no verdict of its own, and a blocker
 * brought back in the console is listed at once, before the round is weighed again.
 */
export function verdictOf(
  { loopVerdict: stored, summary }: Pick<Review, 'loopVerdict' | 'summary'>,
  findings: Pick<LlmFinding, 'severity'>[],
): LoopVerdict {
  if (stored !== null && stored !== 'mergeable') return stored
  return loopVerdict(findings, !isPartialSummary(summary))
}
