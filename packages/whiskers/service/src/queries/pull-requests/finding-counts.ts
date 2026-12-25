import {
  type Finding,
  findingTable,
  pullRequestTable,
  reviewTable,
  type SeverityCounts,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray } from 'drizzle-orm'
import { dismissedAmong } from '../../review/dismissed'
import { BLOCKING_SEVERITIES } from '../../review/render'
import { fetchSuppressions } from '../../review/suppressions'
import { isPullRequestOfReview } from '../../shared/review-state'
import { NONE_OPEN } from './constants'
import type { FindingCounts, SettledPull } from './types'

function countBySeverity(findings: Finding[]): SeverityCounts {
  const counts = { ...NONE_OPEN }
  for (const { severity } of findings) counts[severity] += 1
  return counts
}

/** Each blocker once, however many rounds listed it. One without an id counts where it stands now. */
function countRaised(history: Finding[], settledId: string | undefined): number {
  const ids = history
    .filter(({ severity }) => BLOCKING_SEVERITIES.has(severity))
    .filter(({ fingerprint, reviewId }) => fingerprint !== null || reviewId === settledId)
    .map(({ fingerprint, id }) => fingerprint ?? id)
  return new Set(ids).size
}

/** Every finding the reviews of these pull requests ever listed, by pull request. */
async function findingsOf(pullIds: string[]): Promise<Map<string, Finding[]>> {
  const rows = await db
    .select({ pullId: pullRequestTable.id, finding: findingTable })
    .from(findingTable)
    .innerJoin(reviewTable, eq(reviewTable.id, findingTable.reviewId))
    .innerJoin(pullRequestTable, isPullRequestOfReview)
    .where(and(inArray(pullRequestTable.id, pullIds), eq(reviewTable.status, 'completed')))
  const byPull = Map.groupBy(rows, ({ pullId }) => pullId)
  return new Map([...byPull].map(([id, own]) => [id, own.map(({ finding }) => finding)]))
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
  const findings = await findingsOf(reviewed.map(({ id }) => id))
  const found = reviewed.filter(({ id }) => findings.has(id))
  const byRepository = Map.groupBy(found, ({ owner, repo }) => `${owner}/${repo}`)
  const counts = await Promise.all(
    [...byRepository].map(async ([repository, own]) => {
      const hasDismissals = (await fetchSuppressions(repository)).length > 0
      return await Promise.all(
        own.map(async ({ id, settled }) => {
          const history = findings.get(id) ?? []
          const listed = history.filter(({ reviewId }) => reviewId === settled?.id)
          const isDismissed = hasDismissals
            ? await dismissedAmong(repository, history)
            : () => false
          const open = countBySeverity(listed.filter((row) => !isDismissed(row)))
          return [id, { open, raised: countRaised(history, settled?.id) }] as const
        }),
      )
    }),
  )
  return new Map(counts.flat())
}
