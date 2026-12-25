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
import { fetchSuppressions } from '../../review/suppressions'
import { isPullRequestOfReview } from '../../shared/review-state'
import { NONE_OPEN } from './constants'
import type { SettledPull } from './types'

function countBySeverity(findings: Finding[]): SeverityCounts {
  const counts = { ...NONE_OPEN }
  for (const { severity } of findings) counts[severity] += 1
  return counts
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
 * What the last verdict on each pull request still holds against it, by its id. A finding dismissed
 * in the console keeps its row on the review and is not among them; earlier rounds are read along
 * for the other titles it had. Studio is asked once per repository, silent or not.
 */
export async function openFindingsOf(pulls: SettledPull[]): Promise<Map<string, SeverityCounts>> {
  const found = pulls.filter(({ settled }) => settled && settled.findingCount > 0)
  if (found.length === 0) return new Map()
  const findings = await findingsOf(found.map(({ id }) => id))
  const byRepository = Map.groupBy(found, ({ owner, repo }) => `${owner}/${repo}`)
  const counts = await Promise.all(
    [...byRepository].map(async ([repository, own]) => {
      const hasDismissals = (await fetchSuppressions(repository)).length > 0
      return await Promise.all(
        own.map(async ({ id, settled }) => {
          const history = findings.get(id) ?? []
          const listed = history.filter(({ reviewId }) => reviewId === settled?.id)
          if (!hasDismissals) return [id, countBySeverity(listed)] as const
          const isDismissed = await dismissedAmong(repository, history)
          return [id, countBySeverity(listed.filter((row) => !isDismissed(row)))] as const
        }),
      )
    }),
  )
  return new Map(counts.flat())
}
