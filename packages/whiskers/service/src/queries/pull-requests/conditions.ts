import {
  PULL_REQUEST_BANDS,
  type PullRequestListQuery,
  pullRequestTable,
} from '@code-whiskers/whiskers-domain'
import { and, eq, gt, ilike, inArray, lt, or, type SQL, sql } from 'drizzle-orm'
import { containsPattern } from '../shared/sql'
import { bandRank } from './band'

const repositoryName = sql`${pullRequestTable.owner} || '/' || ${pullRequestTable.repo}`
const pullRequestName = sql`${repositoryName} || '#' || ${pullRequestTable.number}`

const contains = (text: string): SQL | undefined => {
  const pattern = containsPattern(text)
  return or(
    ilike(pullRequestTable.title, pattern),
    ilike(pullRequestTable.author, pattern),
    ilike(pullRequestTable.headRef, pattern),
    ilike(pullRequestName, pattern),
  )
}

/** What a reader asked for besides the state; the counts of every state follow it too. */
export const isAskedFor = ({
  repository,
  owner,
  q,
  author,
  refs,
}: Pick<PullRequestListQuery, 'repository' | 'owner' | 'q' | 'author' | 'refs'>): SQL | undefined =>
  and(
    repository ? eq(sql`lower(${repositoryName})`, repository.toLowerCase()) : undefined,
    owner && !repository
      ? eq(sql`lower(${pullRequestTable.owner})`, owner.toLowerCase())
      : undefined,
    author ? eq(sql`lower(${pullRequestTable.author})`, author.toLowerCase()) : undefined,
    q ? contains(q) : undefined,
    refs ? inArray(sql`lower(${pullRequestName})`, refs) : undefined,
  )

/** Rows below the one a page ended on, in the order that page had. */
export const isAfter = (cursor: PullRequestListQuery['cursor']): SQL | undefined => {
  if (!cursor) return undefined
  const isOlder = or(
    lt(pullRequestTable.updatedAt, cursor.updatedAt),
    and(eq(pullRequestTable.updatedAt, cursor.updatedAt), lt(pullRequestTable.id, cursor.id)),
  )
  if (!cursor.band) return isOlder
  const rank = PULL_REQUEST_BANDS.indexOf(cursor.band)
  return or(gt(bandRank, rank), and(eq(bandRank, rank), isOlder))
}
