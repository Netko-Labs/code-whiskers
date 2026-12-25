import { type ReleaseCommit, releaseCommitTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, getTableColumns, inArray, ne, sql } from 'drizzle-orm'
import { inList, type Row } from '../shared/sql'
import { normalizeEvent } from '../tracker'
import { SUSPECT_EVENT_SAMPLE } from './constants'
import type { ReviewVerdict } from './types'

export async function commitsOf(releaseId: string): Promise<Omit<ReleaseCommit, 'releaseId'>[]> {
  const rows = await db
    .select()
    .from(releaseCommitTable)
    .where(eq(releaseCommitTable.releaseId, releaseId))
    .orderBy(desc(releaseCommitTable.committedAt))
  return rows.map(({ releaseId: _, ...commit }) => commit)
}

/**
 * The newest review of each pull request, keyed by its number. A merge often stops the review of
 * the last push, which then says nothing; the one before it still does.
 */
export async function reviewVerdictsOf(
  repository: string | null,
  prNumbers: number[],
): Promise<Map<number, ReviewVerdict>> {
  const [owner, repo] = repository?.split('/') ?? []
  if (!owner || !repo || prNumbers.length === 0) return new Map()
  const { prNumber, id, status, verdict, createdAt } = getTableColumns(reviewTable)
  const rows = await db
    .selectDistinctOn([prNumber], { prNumber, id, status, verdict })
    .from(reviewTable)
    .where(
      and(
        ne(status, 'superseded'),
        sql`lower(${reviewTable.owner}) = ${owner.toLowerCase()}`,
        sql`lower(${reviewTable.repo}) = ${repo.toLowerCase()}`,
        inArray(prNumber, prNumbers),
      ),
    )
    .orderBy(prNumber, desc(createdAt))
  return new Map(rows.map(({ prNumber, ...review }) => [prNumber, review]))
}

function payloadOf(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

/** In-app frame paths from each issue's newest events, causes included: where it actually runs. */
export async function inAppFramesOf(issueIds: string[]): Promise<Map<string, string[]>> {
  if (issueIds.length === 0) return new Map()
  const rows = (await db.execute(sql`
    select issue_id, payload from (
      select issue_id, payload,
        row_number() over (partition by issue_id order by received_at desc) as n
      from event where issue_id in (${inList(issueIds)})
    ) sampled where n <= ${SUSPECT_EVENT_SAMPLE}`)) as Row[]
  const frames = new Map<string, Set<string>>()
  for (const row of rows) {
    const id = String(row.issue_id)
    const seen = frames.get(id) ?? new Set<string>()
    const { exceptions } = normalizeEvent(payloadOf(row.payload))
    for (const frame of exceptions.flatMap(({ frames }) => frames)) {
      if (frame.isInApp && frame.file !== '<unknown>') seen.add(frame.file)
    }
    frames.set(id, seen)
  }
  return new Map([...frames].map(([id, files]) => [id, [...files]]))
}
