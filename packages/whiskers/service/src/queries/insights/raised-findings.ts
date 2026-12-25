import { findingTable, type HotspotPlace, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, asc, desc, eq, gt, type SQL, sql } from 'drizzle-orm'
import { HOTSPOT_WINDOW_MS } from './constants'
import type { RaisedFinding } from './types'
import { directoryOf } from './utils'

const isAt = ({ repository, directory }: HotspotPlace): SQL | undefined =>
  and(
    eq(sql`lower(${reviewTable.owner} || '/' || ${reviewTable.repo})`, repository.toLowerCase()),
    directory === '.' ? undefined : sql`starts_with(${findingTable.file}, ${`${directory}/`})`,
  )

/**
 * What Whiskers raised lately, each finding once per pull request, fixed since or not: a round lists
 * what it still finds again, under the same id. Findings from before they had ids were worded anew
 * by every review, so of those only the ones in the newest review of their pull request are here.
 */
export async function raisedFindings(place?: HotspotPlace): Promise<RaisedFinding[]> {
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
  const raised = new Map<string, RaisedFinding>()
  for (const { fingerprint, ...row } of rows) {
    const isOpen = newestIds.has(row.reviewId)
    if (!fingerprint && !isOpen) continue
    const key = [row.owner, row.repo, row.prNumber, fingerprint ?? row.id].join('\u0000')
    raised.set(key, { ...row, isOpen })
  }
  const found = [...raised.values()]
  return place ? found.filter(({ file }) => directoryOf(file) === place.directory) : found
}
