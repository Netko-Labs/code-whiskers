import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { closestTo, isOpenBlocker, threadClaim } from '../settle'
import type { ClosedRound, PriorThread, ReviewedFinding } from '../types'
import { carry } from './carry'
import { SEVERITY_RANK } from './constants'
import {
  createFingerprintClaim,
  findingFingerprint,
  identityOfFinding,
  identityOfThread,
  lineageOf,
} from './fingerprint'
import { limitLoop } from './limits'
import type { FingerprintClaim, RoundInput } from './types'
import { loopVerdict } from './verdict'

function matchingThread(finding: LlmFinding, threads: PriorThread[]): PriorThread | undefined {
  const standing = threads.filter((thread) => !thread.isFixed)
  return closestTo(finding, standing, threadClaim) ?? closestTo(finding, threads, threadClaim)
}

/** A repeat the model now rates lower still reads as the blocker GitHub shows. */
function severityOf(finding: LlmFinding, thread: PriorThread | undefined) {
  const shown = thread?.severity
  if (!shown || thread.isOutdated || !isOpenBlocker(thread)) return finding.severity
  return SEVERITY_RANK[shown] > SEVERITY_RANK[finding.severity] ? shown : finding.severity
}

function track(
  finding: LlmFinding,
  isFresh: boolean,
  input: RoundInput,
  claim: FingerprintClaim,
): ReviewedFinding {
  const lineage = lineageOf(input.ref)
  const thread = matchingThread(finding, input.priorThreads)
  const prior = thread ? undefined : closestTo(finding, input.previous, (row) => row)
  const identity = thread
    ? identityOfThread(thread, input.previous, lineage, input.round)
    : prior && identityOfFinding(prior, lineage, input.round)
  return {
    ...finding,
    severity: severityOf(finding, thread),
    fingerprint: claim(
      identity?.fingerprint ?? findingFingerprint(lineage, finding.file, finding.title),
      finding,
    ),
    sinceRound: identity?.sinceRound ?? input.round,
    threadUrl: isFresh ? null : (thread?.url ?? prior?.threadUrl ?? null),
  }
}

/**
 * Gives every open finding its id across rounds, carries forward blockers this review could not
 * see, picks out the ones the push fixed, and says where the loop stands.
 */
export function closeRound(input: RoundInput): ClosedRound {
  const lineage = lineageOf(input.ref)
  const claim = createFingerprintClaim(lineage)
  const repeated = input.repeated.map((finding) => track(finding, false, input, claim))
  const carried = input.earlier.open.map((thread) => carry(thread, input, claim))
  const fresh = input.fresh.map((finding) => track(finding, true, input, claim))
  const findings = [...fresh, ...repeated, ...carried]
  const { fixed } = input.earlier
  const fixedFingerprints = fixed.map(
    (thread) => identityOfThread(thread, input.previous, lineage, input.round).fingerprint,
  )
  const limited = limitLoop(
    loopVerdict(findings, input.isComplete),
    input.round,
    findings,
    input.before,
    input.isTooLong,
  )
  return {
    round: input.round,
    verdict: limited.verdict,
    humanReason: limited.humanReason,
    fresh,
    findings,
    fixed,
    fixedFingerprints: [...new Set(fixedFingerprints)],
  }
}
