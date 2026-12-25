import { type HotspotPlace, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { dismissalsIn, dismissedBy } from '../../review/dismissed'
import { listedFindings, raisedOnce } from './raised-findings'
import type { HotspotFindings, ListedFinding } from './types'

const newestFirst = (a: ListedFinding, b: ListedFinding) =>
  b.reviewedAt.getTime() - a.reviewedAt.getTime() ||
  a.file.localeCompare(b.file) ||
  (a.line ?? 0) - (b.line ?? 0)

/**
 * Told for each pull request by itself, like its page: every title its findings had counts, also
 * one that only an answer to it still has.
 */
async function dismissedOf(
  listed: ListedFinding[],
): Promise<Map<number, ReturnType<typeof dismissedBy>>> {
  const [first] = listed
  if (!first) return new Map()
  const { owner, repo } = first
  const numbers = new Set(listed.map(({ prNumber }) => prNumber))
  const [suppressed, reviews] = await Promise.all([
    dismissalsIn(`${owner}/${repo}`),
    db
      .select({ prNumber: reviewTable.prNumber, answered: reviewTable.answered })
      .from(reviewTable)
      .where(
        and(
          eq(reviewTable.owner, owner),
          eq(reviewTable.repo, repo),
          inArray(reviewTable.prNumber, [...numbers]),
        ),
      ),
  ])
  const answered = reviews.flatMap(({ prNumber, answered: own }) =>
    own.map((finding) => ({ ...finding, prNumber })),
  )
  const byPull = Map.groupBy([...listed, ...answered], ({ prNumber }) => prNumber)
  return new Map([...byPull].map(([number, own]) => [number, dismissedBy(suppressed, own)]))
}

/** What one row of the hotspots counted, by the pull request it was raised on, the last one first. */
export const getHotspotFindings = async (place: HotspotPlace): Promise<HotspotFindings> => {
  const listed = await listedFindings(place)
  const dismissed = await dismissedOf(listed)
  const findings = raisedOnce(listed).sort(newestFirst)
  const byPull = Map.groupBy(findings, ({ prNumber }) => prNumber)
  const pulls = await db
    .select({
      number: pullRequestTable.number,
      title: pullRequestTable.title,
      state: pullRequestTable.state,
    })
    .from(pullRequestTable)
    .where(
      and(
        eq(
          sql`lower(${pullRequestTable.owner} || '/' || ${pullRequestTable.repo})`,
          place.repository.toLowerCase(),
        ),
        inArray(pullRequestTable.number, [...byPull.keys()]),
      ),
    )
  const known = new Map(pulls.map((pull) => [pull.number, pull]))
  return {
    ...place,
    total: findings.length,
    pullRequests: [...byPull].flatMap(([number, own]) => {
      const [newest] = own
      if (!newest) return []
      const { title = null, state = null } = known.get(number) ?? {}
      const isOpen = (finding: ListedFinding) =>
        finding.isStanding && state !== 'closed' && !dismissed.get(number)?.(finding)
      return {
        number,
        title,
        state,
        reviewId: newest.reviewId,
        findings: own.map((finding) => ({
          id: finding.id,
          file: finding.file,
          line: finding.line,
          severity: finding.severity,
          title: finding.title,
          isOpen: isOpen(finding),
        })),
      }
    }),
  }
}
