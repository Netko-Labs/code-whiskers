import type { Finding, FindingInsert } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import type { ClosedRound, ReviewedFinding } from '../types'
import { identityOfFinding, lineageOf } from './fingerprint'
import { categoryOf, textOrNull } from './utils'

export function findingRows(reviewId: string, findings: ReviewedFinding[]): FindingInsert[] {
  return findings.map((f) => ({
    reviewId,
    file: f.file,
    line: f.line,
    severity: f.severity,
    category: f.category,
    title: f.title,
    body: f.body,
    suggestion: f.suggestion,
    fingerprint: f.fingerprint,
    doneWhen: textOrNull(f.doneWhen),
    evidence: textOrNull(f.evidence),
    sinceRound: f.sinceRound,
    threadUrl: f.threadUrl,
    recheck: f.recheck ?? null,
    recheckReason: textOrNull(f.recheckReason),
  }))
}

/** A stored row as the finding it was; one from before ids existed gets its id derived. */
export function findingOfRow(row: Finding, ref: PrRef, round: number): ReviewedFinding {
  return {
    file: row.file,
    line: row.line,
    severity: row.severity,
    category: categoryOf(row.category),
    title: row.title,
    body: row.body,
    suggestion: row.suggestion,
    evidence: row.evidence ?? '',
    doneWhen: row.doneWhen,
    ...identityOfFinding(row, lineageOf(ref), round),
    threadUrl: row.threadUrl,
    recheck: row.recheck,
    recheckReason: row.recheckReason,
  }
}

/** Fresh findings learn their thread only once GitHub has them. */
export function withThreadUrls(loop: ClosedRound, urls: Map<string, string>): ClosedRound {
  if (urls.size === 0) return loop
  const link = (f: ReviewedFinding) => ({ ...f, threadUrl: urls.get(f.fingerprint) ?? f.threadUrl })
  return { ...loop, fresh: loop.fresh.map(link), findings: loop.findings.map(link) }
}
