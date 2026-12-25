import {
  findingTable,
  pullRequestTable,
  reviewTable,
  type SeverityCounts,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray } from 'drizzle-orm'
import { dismissalsIn, dismissedBy } from '../../review/dismissed'
import { BLOCKING_SEVERITIES } from '../../review/render'
import { isPullRequestOfReview } from '../../shared/review-state'
import { NONE_OPEN } from './constants'
import type { CountedFinding, FindingCounts, SettledPull } from './types'

function countBySeverity(findings: CountedFinding[]): SeverityCounts {
  const counts = { ...NONE_OPEN }
  for (const { severity } of findings) counts[severity] += 1
  return counts
}

/** Each blocker once, however many rounds listed it. One without an id counts where it stands now. */
function countRaised(history: CountedFinding[], settledId: string | undefined): number {
  const ids = history
    .filter(({ severity }) => BLOCKING_SEVERITIES.has(severity))
    .filter(({ fingerprint, reviewId }) => fingerprint !== null || reviewId === settledId)
    .map(({ fingerprint, id }) => fingerprint ?? id)
  return new Set(ids).size
}

/** Every finding the reviews of these pull requests ever listed, by pull request. */
async function findingsOf(pullIds: string[]): Promise<Map<string, CountedFinding[]>> {
  const rows = await db
    .select({
      pullId: pullRequestTable.id,
      id: findingTable.id,
      reviewId: findingTable.reviewId,
      file: findingTable.file,
      title: findingTable.title,
      severity: findingTable.severity,
      fingerprint: findingTable.fingerprint,
    })
    .from(findingTable)
    .innerJoin(reviewTable, eq(reviewTable.id, findingTable.reviewId))
    .innerJoin(pullRequestTable, isPullRequestOfReview)
    .where(and(inArray(pullRequestTable.id, pullIds), eq(reviewTable.status, 'completed')))
  return Map.groupBy(rows, ({ pullId }) => pullId)
}

/** What was answered after its review, by pull request: raised there, and open no more. */
async function answeredOf(pullIds: string[]): Promise<Map<string, CountedFinding[]>> {
  const reviews = await db
    .select({ pullId: pullRequestTable.id, answered: reviewTable.answered })
    .from(reviewTable)
    .innerJoin(pullRequestTable, isPullRequestOfReview)
    .where(and(inArray(pullRequestTable.id, pullIds), eq(reviewTable.status, 'completed')))
  const kept = reviews.filter(({ answered }) => answered.length > 0)
  const byPull = Map.groupBy(kept, ({ pullId }) => pullId)
  return new Map([...byPull].map(([id, own]) => [id, own.flatMap(({ answered }) => answered)]))
}

/**
 * What the last verdict on each pull request still holds against it, and how much there was to fix
 * over all rounds, by its id. A finding dismissed in the console keeps its row on the review and is
 * not open; earlier rounds are read along for the other titles it had. Studio is asked once per
 * repository, silent or not.
 */
export async function findingCountsOf(pulls: SettledPull[]): Promise<Map<string, FindingCounts>> {
  const reviewed = pulls.filter(({ settled }) => settled)
  if (reviewed.length === 0) return new Map()
  const ids = reviewed.map(({ id }) => id)
  const [findings, answered] = await Promise.all([findingsOf(ids), answeredOf(ids)])
  const found = reviewed.filter(({ id }) => findings.has(id) || answered.has(id))
  const byRepository = Map.groupBy(found, ({ owner, repo }) => `${owner}/${repo}`)
  const counts = await Promise.all(
    [...byRepository].map(async ([repository, own]) => {
      const suppressed = await dismissalsIn(repository)
      return own.map(({ id, settled }) => {
        const history = findings.get(id) ?? []
        const known = [...history, ...(answered.get(id) ?? [])]
        const isDismissed = dismissedBy(suppressed, known)
        const listed = history.filter(({ reviewId }) => reviewId === settled?.id)
        const open = countBySeverity(listed.filter((row) => !isDismissed(row)))
        const raised = countRaised(known, settled?.id)
        return [id, { open, raised }] as const
      })
    }),
  )
  return new Map(counts.flat())
}
