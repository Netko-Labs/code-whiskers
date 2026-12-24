import type { Finding, LoopVerdict } from '@code-whiskers/whiskers-domain'
import { BLOCKING_SEVERITIES } from '../render'
import type { HumanReason } from '../types'
import { MAX_ROUNDS } from './constants'
import type { LoopFinding } from './types'

function blockingIds(findings: Pick<Finding, 'severity' | 'fingerprint'>[]): Set<string> {
  return new Set(
    findings
      .filter((f) => BLOCKING_SEVERITIES.has(f.severity) && f.fingerprint)
      .map((f) => f.fingerprint as string),
  )
}

/**
 * Hands over to a person instead of spinning: at the round limit, when two pushes in a row left the
 * same blockers standing, or when nothing blocks but part of the change is too long to read.
 */
export function limitLoop(
  verdict: LoopVerdict,
  round: number,
  findings: LoopFinding[],
  previous: Pick<Finding, 'severity' | 'fingerprint'>[],
  isTooLong = false,
): { verdict: LoopVerdict; humanReason: HumanReason | null } {
  if (verdict === 'mergeable') return { verdict, humanReason: null }
  const isBlocked = findings.some((f) => BLOCKING_SEVERITIES.has(f.severity))
  if (!isBlocked && (isTooLong || round >= MAX_ROUNDS)) {
    return { verdict: 'needs_human', humanReason: 'unread' }
  }
  if (round >= MAX_ROUNDS) return { verdict: 'needs_human', humanReason: 'round_limit' }
  const now = blockingIds(findings)
  const before = blockingIds(previous)
  const isUnchanged =
    now.size > 0 && now.size === before.size && [...now].every((id) => before.has(id))
  // Two pushes in a row left every blocker standing: raised by round N-2 at the latest.
  const isStalled =
    isUnchanged &&
    findings
      .filter((f) => BLOCKING_SEVERITIES.has(f.severity))
      .every((f) => f.sinceRound <= round - 2)
  return isStalled
    ? { verdict: 'needs_human', humanReason: 'stalled' }
    : { verdict, humanReason: null }
}
