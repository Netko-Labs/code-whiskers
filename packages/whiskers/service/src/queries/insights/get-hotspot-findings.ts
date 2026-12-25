import { type HotspotPlace, pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { raisedFindings } from './raised-findings'
import type { HotspotFindings, RaisedFinding } from './types'

const newestFirst = (a: RaisedFinding, b: RaisedFinding) =>
  b.reviewedAt.getTime() - a.reviewedAt.getTime() ||
  a.file.localeCompare(b.file) ||
  (a.line ?? 0) - (b.line ?? 0)

/** What one row of the hotspots counted, by the pull request it was raised on, the last one first. */
export const getHotspotFindings = async (place: HotspotPlace): Promise<HotspotFindings> => {
  const findings = (await raisedFindings(place)).sort(newestFirst)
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
      return {
        number,
        title: known.get(number)?.title ?? null,
        state: known.get(number)?.state ?? null,
        reviewId: newest.reviewId,
        findings: own.map(({ id, file, line, severity, title, isOpen }) => ({
          id,
          file,
          line,
          severity,
          title,
          isOpen,
        })),
      }
    }),
  }
}
