import type { WhiskersFinding, WhiskersReview } from '@/integrations/whiskers'
import type {
  FileGroup,
  FindingClaim,
  FindingSeverity,
  OpenFindings,
  RaisedFinding,
  ReviewedFinding,
} from '../types'
import { LINE_WINDOW, NEARBY_TITLE, SAME_TITLE, SEVERITY_RANK, TITLE_STOPWORDS } from '../values'
import { isPartialReview } from './format'

function titleWords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[`'"()[\]{}.,:;!?]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2 && !TITLE_STOPWORDS.has(word)),
  )
}

function titleSimilarity(a: string, b: string): number {
  const left = titleWords(a)
  const right = titleWords(b)
  if (left.size === 0 || right.size === 0)
    return a.trim().toLowerCase() === b.trim().toLowerCase() ? 1 : 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared += 1
  return shared / (left.size + right.size - shared)
}

/** By the worker's id; without one, the same file and a similar title, or a looser one close by. */
export function isSameFinding(a: FindingClaim, b: FindingClaim): boolean {
  if (a.fingerprint && b.fingerprint) return a.fingerprint === b.fingerprint
  if (a.file !== b.file) return false
  const score = titleSimilarity(a.title, b.title)
  if (score >= SAME_TITLE) return true
  const isNearby = a.line !== null && b.line !== null && Math.abs(a.line - b.line) <= LINE_WINDOW
  return isNearby && score >= NEARBY_TITLE
}

/** What holds a merge. The rest are suggestions. */
export function isBlocking(severity: FindingSeverity): boolean {
  return severity === 'critical' || severity === 'high'
}

const isOpen = ({ status }: ReviewedFinding): boolean => status === 'open'

/** What is still open, the worst first: what holds the merge, and what does not. */
export function openFindings(entries: ReviewedFinding[]): OpenFindings {
  const open = entries.filter(isOpen).sort(bySeverity)
  return {
    blockers: open.filter(({ finding }) => isBlocking(finding.severity)),
    suggestions: open.filter(({ finding }) => !isBlocking(finding.severity)),
  }
}

/** A complete full read vouches for what it no longer reports; a delta or partial one does not. */
function isFullRead(push: WhiskersReview): boolean {
  return push.diffScope === 'full' && !isPartialReview(push.summary)
}

const STILL_OPEN = { status: 'open', settledBy: null } as const

/** `later` are the pushes read after the one that raised it, oldest first. */
function settlementOf(
  { fingerprint, severity, answer }: RaisedFinding,
  raisedBy: WhiskersReview,
  later: WhiskersReview[],
): Pick<ReviewedFinding, 'status' | 'settledBy'> {
  const isNamed = (ids: string[] | undefined) => !!fingerprint && !!ids?.includes(fingerprint)
  for (const push of later) {
    if (isNamed(push.fixedSinceLastRound)) return { status: 'fixed', settledBy: push }
    if (isNamed(push.withdrawnSinceLastRound)) return { status: 'answered', settledBy: push }
  }
  if (answer) return { status: 'answered', settledBy: raisedBy }
  const next = later[0] ?? null
  // An open blocker is carried from push to push. One the next push neither has nor names was
  // answered by a person. No list at all, unlike an empty one, is a worker too old to name any.
  if (next && fingerprint && isBlocking(severity)) {
    return { status: next.fixedSinceLastRound ? 'answered' : 'fixed', settledBy: next }
  }
  const fullRead = later.find(isFullRead)
  return fullRead
    ? { status: 'fixed', settledBy: fullRead }
    : { status: 'outdated', settledBy: next }
}

export const newestFirst = (reviews: WhiskersReview[]): WhiskersReview[] =>
  [...reviews].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

/** The push whose findings a page shows: the chosen one once done, else the last done before it. */
export function basisPush(
  pushes: WhiskersReview[],
  selectedId: string,
): WhiskersReview | undefined {
  const selected = pushes.find((push) => push.id === selectedId)
  if (!selected) return undefined
  if (selected.status === 'completed') return selected
  return newestFirst(
    pushes.filter((push) => push.status === 'completed' && push.createdAt < selected.createdAt),
  )[0]
}

const isFixedBy = (push: WhiskersReview | null, { fingerprint }: WhiskersFinding): boolean =>
  !!fingerprint && !!push?.fixedSinceLastRound?.includes(fingerprint)

/**
 * Every finding as of `basis`, once: its own are open until somebody answers, and one of an earlier
 * push that it lacks was settled on the way, or just not raised again. What was dismissed here is
 * answered, but for what a push had fixed: that was put away for the next time.
 */
export function findingsAsOf(
  pushes: WhiskersReview[],
  findings: RaisedFinding[],
  basis: WhiskersReview,
  isDismissed: (finding: WhiskersFinding) => boolean,
): ReviewedFinding[] {
  const read = newestFirst(
    pushes.filter((push) => push.status === 'completed' && push.createdAt <= basis.createdAt),
  )
  const result: Omit<ReviewedFinding, 'isDismissed'>[] = findings
    .filter((finding) => finding.reviewId === basis.id)
    .map((finding) => ({
      finding,
      reportedBy: basis,
      ...(finding.answer ? settlementOf(finding, basis, []) : STILL_OPEN),
    }))

  for (const [index, push] of read.entries()) {
    if (push.id === basis.id) continue
    const later = read.slice(0, index).reverse()
    for (const finding of findings) {
      if (finding.reviewId !== push.id) continue
      if (result.some((known) => isSameFinding(known.finding, finding))) continue
      result.push({ finding, reportedBy: push, ...settlementOf(finding, push, later) })
    }
  }

  return result.map((entry) =>
    isDismissed(entry.finding) && !isFixedBy(entry.settledBy, entry.finding)
      ? { ...entry, status: 'answered', isDismissed: true }
      : { ...entry, isDismissed: false },
  )
}

/** Findings a push raised that the one read before it did not. */
export function newFindingCount(
  push: WhiskersReview,
  previous: WhiskersReview | undefined,
  findings: WhiskersFinding[],
): number {
  const own = findings.filter((finding) => finding.reviewId === push.id)
  if (!previous) return own.length
  const before = findings.filter((finding) => finding.reviewId === previous.id)
  return own.filter((finding) => !before.some((prior) => isSameFinding(prior, finding))).length
}

/** The worst first, then by place. */
function bySeverity(a: ReviewedFinding, b: ReviewedFinding): number {
  return (
    SEVERITY_RANK[a.finding.severity] - SEVERITY_RANK[b.finding.severity] ||
    a.finding.file.localeCompare(b.finding.file) ||
    (a.finding.line ?? 0) - (b.finding.line ?? 0)
  )
}

/** Files ordered by their worst finding, then by how many. */
export function groupByFile(entries: ReviewedFinding[]): FileGroup[] {
  const byFile = new Map<string, ReviewedFinding[]>()
  for (const entry of entries) {
    byFile.set(entry.finding.file, [...(byFile.get(entry.finding.file) ?? []), entry])
  }
  return [...byFile]
    .map(([file, own]) => {
      const findings = own.sort(bySeverity)
      return { file, findings, worst: findings[0]?.finding.severity ?? 'low' }
    })
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.worst] - SEVERITY_RANK[b.worst] ||
        b.findings.length - a.findings.length ||
        a.file.localeCompare(b.file),
    )
}
