import type {
  ContractFinding,
  Finding,
  Review,
  ReviewContract,
} from '@code-whiskers/whiskers-domain'
import { coverageOf, incompleteOf } from '../coverage'
import type { PrRef } from '../github'
import { BLOCKING_SEVERITIES, type ReviewReport } from '../render'
import type { ClosedRound } from '../types'
import { SEVERITY_RANK } from './constants'
import { findingFingerprint, lineageOf } from './fingerprint'
import type { ContractInput, ContractSource } from './types'
import { textOrNull } from './utils'
import { verdictOf } from './verdict'

/** The order to fix them in, the same one wherever they are listed. */
export function byWeight(
  a: Pick<ContractFinding, 'id' | 'severity' | 'file' | 'line' | 'title'>,
  b: Pick<ContractFinding, 'id' | 'severity' | 'file' | 'line' | 'title'>,
): number {
  return (
    SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
    a.file.localeCompare(b.file) ||
    (a.line ?? 0) - (b.line ?? 0) ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id)
  )
}

/** What the last check of a finding came to; one that was only raised has had none. */
function checkOf({
  recheck,
  recheckReason,
}: ContractSource): Pick<ContractFinding, 'still_missing' | 'not_checked'> {
  const reason = textOrNull(recheckReason)
  if (!recheck || !reason) return {}
  return recheck === 'open' ? { still_missing: reason } : { not_checked: reason }
}

/** Why it is one, and how the reviewer would mend it. */
function wordsOf({
  body,
  suggestion,
}: ContractSource): Pick<ContractFinding, 'explanation' | 'proposed_fix'> {
  const explanation = textOrNull(body)
  const fix = textOrNull(suggestion)
  return { ...(explanation && { explanation }), ...(fix && { proposed_fix: fix }) }
}

function entryOf(finding: ContractSource, lineage: string, round: number): ContractFinding {
  return {
    id: finding.fingerprint ?? findingFingerprint(lineage, finding.file, finding.title),
    since_round: finding.sinceRound ?? round,
    file: finding.file,
    line: finding.line,
    severity: finding.severity,
    title: finding.title,
    done_when: textOrNull(finding.doneWhen),
    evidence: textOrNull(finding.evidence),
    thread: finding.threadUrl,
    ...checkOf(finding),
  }
}

/** The reviewer's half of the fix loop, as the check run and `/v1` hand it to a coding agent. */
export function buildReviewContract(input: ContractInput): ReviewContract {
  const { ref } = input
  const lineage = lineageOf(ref)
  const entries = input.findings
    .map((finding) => ({
      ...entryOf(finding, lineage, input.round),
      ...(input.isExplained && wordsOf(finding)),
    }))
    .sort(byWeight)
  const incomplete = incompleteOf(input.coverage)
  return {
    pr: lineage,
    head: input.headSha,
    round: input.round,
    verdict: input.verdict,
    blockers: entries.filter((entry) => BLOCKING_SEVERITIES.has(entry.severity)),
    suggestions: entries.filter((entry) => !BLOCKING_SEVERITIES.has(entry.severity)),
    fixed_since_last_round: input.fixed,
    withdrawn_since_last_round: input.withdrawn,
    ...(incomplete && { incomplete }),
    ...(input.remarks.length > 0 && { remarks: input.remarks }),
  }
}

/** A stored review; one from before the loop existed gets its verdict and round derived. */
export function contractOfReview(
  review: Review,
  findings: Finding[],
  isExplained = false,
): ReviewContract {
  return buildReviewContract({
    isExplained,
    ref: { owner: review.owner, repo: review.repo, prNumber: review.prNumber },
    headSha: review.headSha,
    round: review.round ?? 1,
    verdict: verdictOf(review, findings),
    fixed: review.fixedSinceLastRound,
    withdrawn: review.withdrawnSinceLastRound,
    findings,
    coverage: coverageOf(review),
    remarks: review.remarks,
  })
}

export function contractOfRound(
  ref: PrRef,
  headSha: string,
  loop: ClosedRound,
  { coverage, remarks = [] }: Pick<ReviewReport, 'coverage' | 'remarks'>,
): ReviewContract {
  return buildReviewContract({
    ref,
    headSha,
    round: loop.round,
    verdict: loop.verdict,
    fixed: loop.fixedFingerprints,
    withdrawn: loop.withdrawnFingerprints,
    findings: loop.findings,
    coverage,
    remarks,
  })
}
