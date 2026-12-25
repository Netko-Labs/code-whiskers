import { findingTable, type HotspotPlace, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, asc, desc, eq, gt, type SQL, sql } from 'drizzle-orm'
import { HOTSPOT_WINDOW_MS } from './constants'
import type { ListedFinding } from './types'
import { directoryOf } from './utils'

const isAt = ({ repository, directory }: HotspotPlace): SQL | undefined =>
  and(
    eq(sql`lower(${reviewTable.owner} || '/' || ${reviewTable.repo})`, repository.toLowerCase()),
    directory === '.' ? undefined : sql`starts_with(${findingTable.file}, ${`${directory}/`})`,
  )

/** Every finding of every round lately, the oldest round first. */
export async function listedFindings(place?: HotspotPlace): Promise<ListedFinding[]> {
  const isRecent = and(
    eq(reviewTable.status, 'completed'),
    gt(reviewTable.createdAt, new Date(Date.now() - HOTSPOT_WINDOW_MS)),
  )
  const [newest, rows] = await Promise.all([
    db
      .selectDistinctOn([reviewTable.owner, reviewTable.repo, reviewTable.prNumber], {
        id: reviewTable.id,
      })
      .from(reviewTable)
      .where(isRecent)
      .orderBy(
        reviewTable.owner,
        reviewTable.repo,
        reviewTable.prNumber,
        desc(reviewTable.createdAt),
      ),
    db
      .select({
        id: findingTable.id,
        reviewId: reviewTable.id,
        owner: reviewTable.owner,
        repo: reviewTable.repo,
        prNumber: reviewTable.prNumber,
        reviewedAt: reviewTable.createdAt,
        file: findingTable.file,
        line: findingTable.line,
        severity: findingTable.severity,
        title: findingTable.title,
        fingerprint: findingTable.fingerprint,
      })
      .from(findingTable)
      .innerJoin(reviewTable, eq(findingTable.reviewId, reviewTable.id))
      .where(and(isRecent, place && isAt(place)))
      .orderBy(asc(reviewTable.createdAt)),
  ])
  const newestIds = new Set(newest.map(({ id }) => id))
  const listed = rows.map((row) => ({ ...row, isStanding: newestIds.has(row.reviewId) }))
  return place ? listed.filter(({ file }) => directoryOf(file) === place.directory) : listed
}

/**
 * What Whiskers raised, each finding once per pull request, fixed since or not: a round lists what
 * it still finds again, under the same id. Findings from before they had ids were worded anew by
 * every review, so of those only the ones in the newest review of their pull request are here.
 */
export function raisedOnce(listed: ListedFinding[]): ListedFinding[] {
  const raised = new Map<string, ListedFinding>()
  for (const finding of listed) {
    const { id, owner, repo, prNumber, fingerprint, isStanding } = finding
    if (!fingerprint && !isStanding) continue
    raised.set([owner, repo, prNumber, fingerprint ?? id].join('\u0000'), finding)
  }
  return [...raised.values()]
}
